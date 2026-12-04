import { Analyzer } from '../analysis/analyzer'
let analyzer: Analyzer
self.onmessage = (e) => {
  const { samples, time, rate, sensitivity, reset } = e.data
  if (!analyzer || reset)
    analyzer = new Analyzer(rate, 2048, Math.round(rate / 60))
  if (samples) self.postMessage(analyzer.analyze(samples, time, sensitivity))
}
