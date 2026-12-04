import { estimateTempo, median } from './tempo'
import { clamp, mod } from './features'
export interface Grid {
  bpm: number
  confidence: number
  origin: number
  beats: Float32Array
}
function refineSwell(loudness: Float32Array, rate: number, initial: number) {
  const center = loudness.length >> 1,
    radius = Math.round(rate * 40)
  const first = Math.max(0, center - radius),
    last = Math.min(loudness.length, center + radius),
    stride = Math.max(1, Math.round(rate / 20))
  let mean = 0,
    count = 0
  for (let i = first; i < last; i += stride) {
    mean += loudness[i]
    count++
  }
  mean /= Math.max(1, count)
  let best = initial,
    maxPower = 0
  for (let step = -32; step <= 32; step++) {
    const candidate = initial * (1 + step * 0.00125),
      omega = (2 * Math.PI * candidate) / (60 * rate)
    let x = 0,
      y = 0
    for (let i = first; i < last; i += stride) {
      const weight =
        0.5 - 0.5 * Math.cos((2 * Math.PI * (i - first)) / (last - first))
      const value = (loudness[i] - mean) * weight
      x += value * Math.cos(omega * i)
      y += value * Math.sin(omega * i)
    }
    const power = x * x + y * y
    if (power > maxPower) {
      best = candidate
      maxPower = power
    }
  }
  return best
}
export function offlineGrid(samples: Float32Array, rate: number): Grid {
  const hop = Math.max(1, Math.round(rate / 160)),
    fps = rate / hop,
    n = Math.floor(samples.length / hop),
    env = new Float32Array(n),
    loudness = new Float32Array(n)
  let low = 0,
    prevBass = 0,
    prevTotal = 0,
    sumRise = 0,
    total = 0,
    maxRise = 0
  const blocks = Math.max(2, Math.round(fps * 0.05)),
    bassWindow = new Float32Array(blocks),
    fullWindow = new Float32Array(blocks)
  let bassSum = 0,
    fullSum = 0
  const alpha = 1 - Math.exp((-2 * Math.PI * 185) / rate)
  for (let k = 0; k < n; k++) {
    let bass = 0,
      full = 0
    for (let i = k * hop; i < (k + 1) * hop; i++) {
      const x = samples[i]
      low += alpha * (x - low)
      bass += low * low
      full += x * x
    }
    const slot = k % blocks
    bassSum += bass - bassWindow[slot]
    fullSum += full - fullWindow[slot]
    bassWindow[slot] = bass
    fullWindow[slot] = full
    bass = Math.sqrt(Math.max(0, bassSum) / (hop * blocks))
    full = Math.sqrt(Math.max(0, fullSum) / (hop * blocks))
    const rise =
      Math.max(0, bass - prevBass) * 0.84 + Math.max(0, full - prevTotal) * 0.16
    env[k] = rise
    loudness[k] = full
    sumRise += rise
    maxRise = Math.max(maxRise, rise)
    total += full
    prevBass = bass
    prevTotal = full
  }
  // Vote across the entire recording in bounded windows. Leading silence gets no vote.
  const votes: { bpm: number; confidence: number }[] = []
  const window = Math.round(12 * fps)
  for (let i = 0; i < n; i += window) {
    const result = estimateTempo(env.subarray(i, Math.min(n, i + window)), fps)
    if (result.bpm && result.confidence > 0.2) votes.push(result)
  }
  if (!votes.length)
    return { bpm: 0, confidence: 0, origin: 0, beats: new Float32Array() }
  const winning = [...votes].sort(
    (a, b) =>
      votes.filter((v) => Math.abs(v.bpm - b.bpm) < 2).length -
        votes.filter((v) => Math.abs(v.bpm - a.bpm) < 2).length ||
      b.confidence - a.confidence,
  )[0]
  const agreement = votes.filter((v) => Math.abs(v.bpm - winning.bpm) < 2)
  let bpm = median(agreement.map((v) => v.bpm)),
    period = 60 / bpm
  // Refine using separated onset peaks close to the predicted grid, avoiding cumulative drift.
  let sx = 0,
    sy = 0
  const strong: number[] = []
  const threshold = (sumRise / Math.max(1, n)) * 2
  for (let k = 1; k < n - 1; k++)
    if (env[k] > threshold && env[k] >= env[k - 1] && env[k] > env[k + 1]) {
      const time = (k + 0.5) / fps,
        phase = (time / period) * 2 * Math.PI,
        w = env[k] ** 2
      sx += Math.cos(phase) * w
      sy += Math.sin(phase) * w
      strong.push(time)
    }
  let origin = mod((Math.atan2(sy, sx) / (Math.PI * 2)) * period, period)
  const pairs = strong
    .map((t) => [Math.round((t - origin) / period), t])
    .filter(([k, t]) => Math.abs(t - origin - k * period) < period * 0.11)
  if (pairs.length >= 4) {
    const midK = pairs.reduce((a, p) => a + p[0], 0) / pairs.length,
      midT = pairs.reduce((a, p) => a + p[1], 0) / pairs.length
    let num = 0,
      den = 0
    for (const [k, t] of pairs) {
      num += (k - midK) * (t - midT)
      den += (k - midK) ** 2
    }
    if (den && Math.abs(num / den - period) < period * 0.02) {
      period = num / den
      bpm = 60 / period
      origin = mod(midT - midK * period, period)
    }
  }
  const confidence = clamp(
    ((median(agreement.map((v) => v.confidence)) * agreement.length) /
      votes.length) *
      clamp((maxRise / (total / n || 1)) * 3, 0.12, 1),
  )
  // Sustained notes often have a clearer amplitude cycle than an attack envelope.
  if (confidence < 0.45) {
    const cycle = estimateTempo(loudness, fps)
    if (cycle.confidence > 0.7 && Math.abs(cycle.bpm - bpm) < bpm * 0.08) {
      bpm = refineSwell(loudness, fps, cycle.bpm)
      period = 60 / bpm
      sx = 0
      sy = 0
      for (let k = 0; k < n; k++) {
        const a = (2 * Math.PI * k) / (fps * period)
        sx += loudness[k] * Math.cos(a)
        sy += loudness[k] * Math.sin(a)
      }
      origin = mod(
        (Math.atan2(sy, sx) * period) / (2 * Math.PI) - blocks / (2 * fps),
        period,
      )
    }
  }
  const beats = Float32Array.from(
    {
      length: Math.max(0, Math.ceil((samples.length / rate - origin) / period)),
    },
    (_, k) => origin + k * period,
  )
  return { bpm, confidence, origin, beats }
}
export function beatAt(
  time: number,
  bpm: number,
  origin: number,
  offsetMs: number,
) {
  const beat = ((time - origin - offsetMs / 1000) * bpm) / 60
  return {
    index: Math.floor(beat),
    beatPhase: mod(beat, 1),
    barPhase: mod(beat, 4) / 4,
  }
}
export function tappedTempo(taps: number[]) {
  const gaps = taps
    .slice(1)
    .map((v, i) => v - taps[i])
    .filter((v) => v >= 0.25 && v <= 1.5)
  return gaps.length ? clamp(60 / median(gaps), 40, 240) : 0
}
