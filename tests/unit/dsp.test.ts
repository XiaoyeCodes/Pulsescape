import { it, expect } from 'vitest'
import { Analyzer } from '../../src/audio/analysis/analyzer'
import { FFT } from '../../src/audio/analysis/fft'
import {
  BeatClock,
  estimateTempo,
  median,
} from '../../src/audio/analysis/tempo'
const rate = 24000,
  size = 2048,
  hop = 256
function clicks(bpm: number, seconds = 12) {
  const data = new Float32Array(rate * seconds),
    times: number[] = []
  for (let t = 0.3; t < seconds - 0.12; t += 60 / bpm) {
    times.push(t)
    for (let j = 0; j < rate * 0.08; j++)
      data[Math.floor(t * rate) + j] =
        0.8 *
        Math.sin((2 * Math.PI * 105 * j) / rate) *
        Math.exp(-j / (rate * 0.018))
  }
  return { data, times }
}
for (const bpm of [90, 120, 128, 140, 174])
  it('tracks synthetic PCM at ' + bpm + ' BPM', () => {
    const { data, times } = clicks(bpm),
      dsp = new Analyzer(rate, size, hop),
      detections: number[] = [],
      env: number[] = []
    for (let i = 0; i + size < data.length; i += hop) {
      const f = dsp.analyze(data.subarray(i, i + size), (i + size / 2) / rate)
      env.push(f.spectralFlux)
      if (f.onset) detections.push(f.time)
    }
    const result = estimateTempo(env, rate / hop)
    expect(Math.abs(result.bpm - bpm)).toBeLessThanOrEqual(2)
    const hits = times.filter((t) =>
      detections.some((v) => Math.abs(t - v) < 0.065),
    ).length
    expect(hits / times.length).toBeGreaterThanOrEqual(0.9)
    expect(hits / detections.length).toBeGreaterThanOrEqual(0.9)
  })
it('separates frequency bands, produces normalized bins and a centroid in Hz', () => {
  const a = new Analyzer(48000),
    f = a.analyze(
      Float32Array.from(
        { length: 2048 },
        (_, i) => 0.6 * Math.sin((2 * Math.PI * 1000 * i) / 48000),
      ),
      1,
    )
  expect(f.bands.mid).toBeGreaterThan(0.5)
  expect(f.bands.bass).toBeLessThan(0.01)
  expect(f.spectralCentroid).toBeCloseTo(1000, -1)
  expect(f.spectrum.length).toBe(64)
  expect(f.rms).toBeCloseTo(0.424, 2)
  expect(f.waveform.length).toBe(256)
  expect(() => new FFT(7)).toThrow()
})
it('coasts through missed beats and rejects silence', () => {
  const c = new BeatClock()
  expect(c.advance(0, false).beat).toBe(false)
  c.advance(0, true, { bpm: 120, confidence: 0.9 })
  c.advance(0.51, true, { bpm: 121, confidence: 0.88 })
  expect(c.advance(0.76, false).beatPhase).toBeCloseTo(0.5, 1)
  expect(c.advance(1.04, false).beat).toBe(true)
  c.advance(2, false, { bpm: 0, confidence: 0 })
  expect(c.confidence).toBeLessThan(0.8)
  expect(estimateTempo(new Float32Array(600), 60).confidence).toBe(0)
  expect(median([])).toBe(0)
})
