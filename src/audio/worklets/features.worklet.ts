import { Analyzer } from '../analysis/analyzer'
declare const sampleRate: number, currentTime: number
declare class AudioWorkletProcessor {
  port: MessagePort
}
declare function registerProcessor(
  name: string,
  processor: typeof AudioWorkletProcessor,
): void
class FeatureProcessor extends AudioWorkletProcessor {
  analyzer = new Analyzer(sampleRate)
  ring = new Float32Array(2048)
  frame = new Float32Array(2048)
  write = 0
  hop = 0
  sensitivity = 1
  constructor() {
    super()
    this.port.onmessage = (e) => {
      if (e.data.reset) {
        this.analyzer = new Analyzer(sampleRate)
        this.ring.fill(0)
        this.hop = 0
      } else this.sensitivity = e.data.sensitivity ?? 1
    }
  }
  process(inputs: Float32Array[][]) {
    const channels = inputs[0]
    if (!channels?.length) return true
    const n = channels[0].length
    for (let i = 0; i < n; i++) {
      let sample = 0
      for (const channel of channels) sample += channel[i]
      this.ring[this.write] = sample / channels.length
      this.write = (this.write + 1) % 2048
    }
    this.hop += n
    if (this.hop >= 512) {
      this.hop -= 512
      this.frame.set(this.ring.subarray(this.write))
      this.frame.set(this.ring.subarray(0, this.write), 2048 - this.write)
      const f = this.analyzer.analyze(this.frame, currentTime, this.sensitivity)
      this.port.postMessage(f, [f.spectrum.buffer, f.waveform.buffer])
    }
    return true
  }
}
registerProcessor('pulse-features', FeatureProcessor)
