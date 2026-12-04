import { synthesize, waveformPeaks } from './synth'
self.onmessage = (e: MessageEvent<number>) => {
  const data = synthesize(e.data)
  self.postMessage(
    { data, peaks: waveformPeaks(data) },
    { transfer: [data.buffer] },
  )
}
