import { analysis } from '../../audio/analysis-link'
import { player } from '../../store/player'
import { selectEffect, studio, useStudio } from '../../store/studio'
import { collection } from './catalog'
import { palettes } from '../palettes'
export function different<T extends { id: string }>(
  items: readonly T[],
  current: string,
) {
  const others = items.filter((x) => x.id !== current)
  return others[Math.floor(Math.random() * others.length)]?.id ?? current
}
export class VJ {
  private lastBar = 0
  private bars = 0
  private baseline = 0
  private lastSwitch = 0
  private running = false
  private lastTime = 0
  frame(now: number) {
    const s = studio(),
      f = analysis.display
    if (!s.auto || !player().playing) {
      this.running = false
      return
    }
    if (!this.running || f.time < this.lastTime) {
      this.lastSwitch = now
      this.baseline = f.rms
      this.bars = 0
      this.lastBar = f.barPhase
      this.running = true
    }
    const delta = Math.max(0, Math.min(0.1, f.time - this.lastTime))
    this.lastTime = f.time
    if (f.bpmConfidence > 0.25 && f.barPhase < this.lastBar - 0.4) this.bars++
    const shift = Math.abs(f.rms - this.baseline) > 0.16
    this.baseline += (f.rms - this.baseline) * (1 - Math.exp(-delta / 2))
    this.lastBar = f.barPhase
    const seconds = (now - this.lastSwitch) / 1000
    if (
      (this.bars >= s.bars ||
        seconds >= (s.bars * 4 * 60) / (f.bpm || 100) ||
        (shift && seconds > 6)) &&
      seconds > 2
    ) {
      this.bars = 0
      this.lastSwitch = now
      selectEffect(different(collection(s.engine), s.effect))
      useStudio.setState({ palette: different(palettes, s.palette) })
    }
  }
}
