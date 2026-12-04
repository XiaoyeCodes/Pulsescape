export interface AudioFrame {
  bass: number
  mid: number
  high: number
  energy: number
  beat: boolean
  beatStrength: number
  spectrum: Float32Array
}
export const silentFrame = (): AudioFrame => ({
  bass: 0,
  mid: 0,
  high: 0,
  energy: 0,
  beat: false,
  beatStrength: 0,
  spectrum: new Float32Array(64),
})
const keys = ['bass', 'mid', 'high', 'energy'] as const
/** Attack/release time constants in seconds, independent of render frequency. */
export class Envelope {
  readonly frame = silentFrame()
  update(input: AudioFrame, dt: number) {
    const out = this.frame,
      attack = 1 - Math.exp(-dt / 0.12),
      release = 1 - Math.exp(-dt / 0.8)
    for (const k of keys) {
      const v = Math.max(0, Math.min(1, input[k]))
      out[k] += (v - out[k]) * (v > out[k] ? attack : release)
    }
    for (let i = 0; i < 64; i++) {
      const v = Math.max(0, Math.min(1, input.spectrum[i] || 0))
      out.spectrum[i] +=
        (v - out.spectrum[i]) * (v > out.spectrum[i] ? attack : release)
    }
    out.beat = input.beat
    out.beatStrength = Math.max(0, Math.min(1, input.beatStrength))
    return out
  }
}
export function createAudioAnalyser(source: AudioNode) {
  const ctx = source.context,
    node = ctx.createAnalyser()
  node.fftSize = 2048
  node.smoothingTimeConstant = 0
  const bins = new Float32Array(node.frequencyBinCount),
    samples = new Float32Array(node.fftSize),
    raw = silentFrame(),
    smooth = new Envelope()
  const edges = Array.from({ length: 65 }, (_, i) =>
    Math.max(
      1,
      Math.min(
        bins.length - 1,
        Math.round(
          (25 *
            (Math.min(18000, ctx.sampleRate / 2) / 25) ** (i / 64) *
            node.fftSize) /
            ctx.sampleRate,
        ),
      ),
    ),
  )
  // A zero-gain sink keeps the analyser clocked without sending source audio to speakers.
  const sink = ctx.createGain()
  sink.gain.value = 0
  source.connect(node)
  node.connect(sink)
  sink.connect(ctx.destination)
  let baseline = 0,
    lastBeat = -10,
    armed = true
  return {
    read(dt: number) {
      node.getFloatFrequencyData(bins)
      node.getFloatTimeDomainData(samples)
      for (let i = 0; i < 64; i++) {
        let sum = 0
        const start = edges[i],
          end = Math.max(start + 1, edges[i + 1])
        for (let j = start; j < end; j++)
          sum += Math.max(0, Math.min(1, (bins[j] + 85) / 65))
        raw.spectrum[i] = sum / (end - start)
      }
      let power = 0,
        bass = 0,
        mid = 0,
        high = 0
      for (const v of samples) power += v * v
      for (let i = 0; i < 64; i++) {
        if (i < 23) bass += raw.spectrum[i]
        else if (i < 46) mid += raw.spectrum[i]
        else high += raw.spectrum[i]
      }
      raw.bass = bass / 23
      raw.mid = mid / 23
      raw.high = high / 18
      raw.energy = Math.min(1, Math.sqrt(power / samples.length) * 2.5)
      const excess = raw.bass - baseline
      raw.beat = armed && excess > 0.08 && ctx.currentTime - lastBeat > 0.38
      if (raw.beat) {
        lastBeat = ctx.currentTime
        armed = false
      }
      if (excess < 0.035) armed = true
      raw.beatStrength = Math.min(1, Math.max(0, excess * 3))
      baseline += (raw.bass - baseline) * (1 - Math.exp(-dt / 0.42))
      return smooth.update(raw, dt)
    },
    dispose() {
      source.disconnect(node)
      node.disconnect()
      sink.disconnect()
    },
  }
}
