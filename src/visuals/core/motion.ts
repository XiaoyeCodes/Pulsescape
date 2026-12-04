import {
  silence,
  type AudioFeatures,
  bandNames,
} from '../../audio/analysis/features'
/** Bound temporal contrast for motion-sensitive viewers, including live input. */
export class MotionLimiter {
  private previous = silence()
  private lastPulse = -Infinity
  filter(input: AudioFeatures, dt: number, time: number) {
    const out = {
        ...input,
        bands: { ...input.bands },
        spectrum: new Float32Array(64),
        waveform: new Float32Array(input.waveform.length),
      },
      a = 1 - Math.exp(-dt / 0.22)
    out.rms = this.previous.rms + (input.rms - this.previous.rms) * a
    for (const k of bandNames)
      out.bands[k] =
        this.previous.bands[k] + (input.bands[k] - this.previous.bands[k]) * a
    for (let i = 0; i < 64; i++)
      out.spectrum[i] =
        this.previous.spectrum[i] +
        (input.spectrum[i] - this.previous.spectrum[i]) * a
    for (let i = 0; i < out.waveform.length; i++)
      out.waveform[i] =
        this.previous.waveform[i] +
        (input.waveform[i] - this.previous.waveform[i]) * a
    const allow = time - this.lastPulse >= 0.5
    if (input.beat || input.kick || input.onset || input.snare || input.hihat) {
      if (allow) this.lastPulse = time
      else out.beat = out.kick = out.onset = out.snare = out.hihat = false
    }
    out.bpmConfidence *= 0.25
    this.previous = out
    return out
  }
}
