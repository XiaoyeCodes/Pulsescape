import { descriptor } from '../../core/catalog'
import type { VisualPreset } from '../../core/types'
import { ThreeStage, type Animate } from './stage'
import { spectrumBars, orbitalRing, phaseScope } from './meters'
import { particles, pulseSphere, kineticType } from './objects'
import { terrainWave, neonTunnel, kaleidoscope } from './fields'
import { inkFlow } from './ink'
const scenes: Record<string, (s: ThreeStage) => Animate> = {
  terrain: terrainWave,
  spectra: spectrumBars,
  orbit: orbitalRing,
  scope: phaseScope,
  particles,
  tunnel: neonTunnel,
  fluid: inkFlow,
  fractal: kaleidoscope,
  sphere: pulseSphere,
  type: kineticType,
}
export function createThreePreset(id: string): VisualPreset {
  const build = scenes[id]
  if (!build) throw Error('Unknown Three.js effect: ' + id)
  let stage: ThreeStage | undefined, animate: Animate
  return {
    ...descriptor(id),
    renderer: 'webgl',
    init(ctx) {
      stage = new ThreeStage(ctx)
      animate = build(stage)
    },
    resize(w, h) {
      stage!.resize(w, h)
    },
    update(f, dt) {
      stage!.update(f, dt)
      animate(f, dt)
    },
    render() {
      stage!.render()
    },
    dispose() {
      stage?.dispose()
      stage = undefined
    },
  }
}
