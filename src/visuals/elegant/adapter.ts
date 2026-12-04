import type { VisualPreset, RenderContext } from '../core/types'
import { descriptor } from '../core/catalog'
import { createElegantEffect } from './module'
import type { ElegantId } from './spec'
import { silentFrame, Envelope } from './audio'
import type { EffectModule } from './types'
export function createStudioElegant(id: ElegantId): VisualPreset {
  let effect: EffectModule | undefined,
    ctx: RenderContext,
    t = 0,
    prevParams: Record<string, number> | undefined,
    lastA = '',
    lastB = '',
    lastBloom: boolean | undefined
  const signal = silentFrame(),
    envelope = new Envelope()
  return {
    ...descriptor(id),
    init(c) {
      ctx = c
      effect = createElegantEffect(id, {
        canvas: c.canvas,
        surface: c.surface ?? c.canvas,
        shared: c.shared,
        externalSizing: true,
      })
      const colors = c.colors()
      effect.setInteractive(!!c.surface)
      effect.init(c.surface ?? c.canvas, {
        palette: [colors[0], colors[1]],
        params: c.values(),
      })
      lastA = colors[0]
      lastB = colors[1]
    },
    resize(w, h) {
      effect?.resize(w, h)
    },
    update(f, dt) {
      const p = ctx.values(),
        colors = ctx.colors()
      if (p !== prevParams) {
        effect!.setParams(p)
        prevParams = p
      }
      if (colors[0] !== lastA || colors[1] !== lastB) {
        effect!.setPalette([colors[0], colors[1]])
        lastA = colors[0]
        lastB = colors[1]
      }
      const bloom = ctx.bloom?.() ?? true
      if (bloom !== lastBloom) {
        effect!.setParams({ bloom: Number(bloom) })
        lastBloom = bloom
      }
      signal.bass = f.bands.bass
      signal.mid = f.bands.mid
      signal.high = f.bands.treble
      signal.energy = f.rms
      signal.beat = f.beat
      signal.beatStrength = Math.min(
        1,
        Math.max(f.bands.bass, f.rms) * f.bpmConfidence,
      )
      signal.spectrum = f.spectrum
      const motion = ctx.reduced() ? dt * 0.32 : dt
      t += motion
      effect!.update(motion, t, envelope.update(signal, dt))
    },
    render() {
      /* EffectComposer renders during the module update, before the shared output capture. */
    },
    dispose() {
      effect?.dispose()
      effect = undefined
    },
  }
}
