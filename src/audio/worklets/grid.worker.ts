import { offlineGrid } from '../analysis/grid'
self.onmessage = (e) => {
  const grid = offlineGrid(e.data.samples, e.data.rate)
  self.postMessage(grid, { transfer: [grid.beats.buffer] })
}
