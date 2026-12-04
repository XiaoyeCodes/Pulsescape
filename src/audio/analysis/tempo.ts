import { clamp, mod } from './features'
export type Tempo = { bpm: number; confidence: number }
export function median(arr: number[]) {
  if (!arr.length) return 0
  const sorted = [...arr].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}
/** Normalized autocorrelation of positive novelty, refined at sub-hop precision. */
export function estimateTempo(
  envelope: ArrayLike<number>,
  rate: number,
): Tempo {
  const n = envelope.length,
    empty = { bpm: 0, confidence: 0 }
  if (n < rate * 2.5) return empty
  let mean = 0,
    max = 0
  for (let i = 0; i < n; i++) {
    mean += envelope[i]
    max = Math.max(max, envelope[i])
  }
  mean /= n
  if (max < 0.00002) return empty
  const x = Float32Array.from(envelope, (v) => Math.max(0, v - mean)),
    lo = Math.max(2, Math.floor((rate * 60) / 200)),
    hi = Math.ceil((rate * 60) / 60)
  const corr = new Float32Array(hi + 2)
  for (let lag = lo - 1; lag <= hi + 1; lag++) {
    let xy = 0,
      xx = 0,
      yy = 0
    for (let j = lag; j < n; j++) {
      const a = x[j],
        b = x[j - lag]
      xy += a * b
      xx += a * a
      yy += b * b
    }
    corr[lag] = xy / (Math.sqrt(xx * yy) || 1)
  }
  let best = lo,
    score = 0
  for (let lag = lo; lag <= hi; lag++) {
    if (corr[lag] < corr[lag - 1] || corr[lag] < corr[lag + 1]) continue
    const bpm = (rate * 60) / lag
    const harmonic = lag * 2 <= hi ? corr[lag * 2] : corr[lag]
    const s =
      corr[lag] *
      (0.94 + 0.06 * harmonic) *
      (bpm >= 80 && bpm <= 160 ? 1.018 : 1) *
      (1 - (0.045 * lag) / hi)
    if (s > score) {
      score = s
      best = lag
    }
  }
  if (score < 0.18) return empty
  // Two identical strong pulses are a better fundamental than their longer octave.
  const middle = Math.round(best / 2)
  const half = [middle - 1, middle, middle + 1].reduce((a, b) =>
    corr[a] > corr[b] ? a : b,
  )
  if (
    half >= lo &&
    corr[half] > 0.965 * corr[best] &&
    corr[half] >= corr[half - 1] &&
    corr[half] >= corr[half + 1]
  )
    best = half
  const a = corr[best - 1],
    b = corr[best],
    c = corr[best + 1],
    denom = a - 2 * b + c
  const offset = denom ? clamp((0.5 * (a - c)) / denom, -0.5, 0.5) : 0
  return {
    bpm: clamp((60 * rate) / (best + offset), 60, 200),
    confidence: clamp((score - 0.14) / 0.78),
  }
}
export class BeatClock {
  bpm = 0
  confidence = 0
  origin = 0
  private previous = -1
  private lastOnset: number | undefined
  advance(time: number, onset: boolean, tempo?: Tempo) {
    if (onset) this.lastOnset = time
    if (tempo?.bpm) {
      if (!this.bpm) {
        this.origin = this.lastOnset ?? time
        this.bpm = tempo.bpm
      } else {
        const elapsedBeats = ((time - this.origin) * this.bpm) / 60
        this.bpm =
          Math.abs(this.bpm - tempo.bpm) < 4
            ? this.bpm * 0.75 + tempo.bpm * 0.25
            : tempo.bpm
        this.origin = time - (elapsedBeats * 60) / this.bpm
      }
      this.confidence = tempo.confidence
    } else if (tempo) this.confidence *= 0.65
    if (!this.bpm) return { beat: false, beatPhase: 0, barPhase: 0 }
    const period = 60 / this.bpm,
      index = Math.round((time - this.origin) / period),
      error = time - this.origin - index * period
    if (onset && Math.abs(error) < period * 0.25) this.origin += error * 0.16
    const beats = (time - this.origin) / period,
      k = Math.floor(beats + 0.000001),
      beat = k !== this.previous && this.confidence > 0.18
    this.previous = k
    return { beat, beatPhase: mod(beats, 1), barPhase: mod(beats, 4) / 4 }
  }
}
