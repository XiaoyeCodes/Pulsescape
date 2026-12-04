import {
  ACESFilmicToneMapping,
  Color,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js'
import { silentFrame } from './audio'
import type { Atelier, Advance, EffectModule } from './types'
import { elegantDefinition, type ElegantId } from './spec'
import { StudioOrbit } from './orbit'
import { studioEnvironment, lightSet } from './lighting'
import { finishShader } from './shaders'
import { liquid } from './liquid'
import { silk } from './silk'
import { water } from './water'
import { astrolabe } from './astrolabe'
import { dust } from './dust'
const builders = { liquid, silk, water, astrolabe, dust }
type Disposable = { dispose(): void }
type Options = {
  stage?: number
  canvas?: HTMLCanvasElement
  surface?: HTMLElement
  shared?: Map<string, Disposable>
  externalSizing?: boolean
}
const neutral = silentFrame()
const fallbackColors = ['#ff7a3d', '#98a9b2']
function pigment(value: string, accent: boolean) {
  const c = new Color(value),
    hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl, SRGBColorSpace)
  // Lift an orange pigment toward amber and compress chroma for the studio lights.
  const warm = hsl.h < 0.13 && hsl.s > 0.35
  return c.setHSL(
    warm ? Math.max(hsl.h, 0.088) : hsl.h,
    Math.min(accent ? 0.17 : 0.45, hsl.s * (accent ? 0.35 : 0.72)),
    accent ? 0.65 : 0.62,
    SRGBColorSpace,
  )
}
export function createElegantEffect(
  id: ElegantId,
  options: Options = {},
): EffectModule {
  const spec = elegantDefinition(id)!,
    stage = options.stage ?? 5,
    params: Record<string, number> = {}
  const primary = new Color(),
    accent = new Color(),
    oldA = new Color(),
    oldB = new Color(),
    newA = new Color(),
    newB = new Color()
  let paletteTime = 1.2,
    initialized = false,
    interactive = true
  const owned: Disposable[] = []
  const own = <T extends Disposable>(v: T) => {
    owned.push(v)
    return v
  }
  let renderer: WebGLRenderer | undefined,
    scene: Scene,
    camera: PerspectiveCamera,
    orbit: StudioOrbit | undefined,
    composer: EffectComposer | undefined,
    bokeh: BokehPass | undefined,
    bloom: UnrealBloomPass | undefined,
    finish: ShaderPass | undefined,
    advance: Advance | undefined
  let previousTone: WebGLRenderer['toneMapping'] = ACESFilmicToneMapping,
    previousExposure = 1,
    previousTransmission = 1,
    previousColor = SRGBColorSpace as string
  let width = 1,
    height = 1,
    scale = 1,
    slow = 0,
    pixelsW = 0,
    pixelsH = 0
  let ownedCanvas: HTMLCanvasElement | undefined
  const surfaceSize = () => {
    if (!renderer) return
    const dpr = options.externalSizing
      ? 1
      : Math.min(1.5, window.devicePixelRatio || 1) * scale
    const w = Math.max(2, Math.round(width * dpr)),
      h = Math.max(2, Math.round(height * dpr))
    if (w === pixelsW && h === pixelsH) return
    pixelsW = w
    pixelsH = h
    renderer.setSize(w, h, false)
    composer?.setSize(w, h)
    camera.aspect = w / h
    if (id === 'liquid') camera.setFocalLength(45)
    // A negative horizontal crop puts the subject to camera-right without moving the orbit target.
    camera.setViewOffset(w, h, -w * 0.055, h * 0.045, w, h)
    camera.updateProjectionMatrix()
  }
  const api: EffectModule = {
    init(container, opts) {
      if (initialized) api.dispose()
      try {
        api.setParams(opts.params)
        const colors = opts.palette
        api.setPalette(colors)
        primary.copy(newA)
        accent.copy(newB)
        paletteTime = 1.2
        const canvas = options.canvas ?? document.createElement('canvas')
        if (!options.canvas) {
          ownedCanvas = canvas
          container.append(canvas)
          canvas.style.cssText =
            'display:block;width:100%;height:100%;touch-action:none'
        }
        renderer =
          (options.shared?.get('three') as WebGLRenderer) ||
          new WebGLRenderer({ canvas, antialias: true, alpha: false })
        options.shared?.set('three', renderer)
        renderer.resetState()
        renderer.setRenderTarget(null)
        previousTone = renderer.toneMapping
        previousExposure = renderer.toneMappingExposure
        previousColor = renderer.outputColorSpace
        previousTransmission = renderer.transmissionResolutionScale
        renderer.outputColorSpace = SRGBColorSpace
        renderer.toneMapping = ACESFilmicToneMapping
        renderer.toneMappingExposure = 1
        renderer.transmissionResolutionScale = 0.55
        scene = new Scene()
        camera = new PerspectiveCamera(spec.shot.fov, 1, 0.035, 180)
        orbit = new StudioOrbit(camera, options.surface ?? canvas, spec.shot)
        orbit.setInteractive(interactive)
        const a: Atelier = {
          scene,
          camera,
          renderer,
          stage,
          params,
          primary,
          accent,
          own,
        }
        let env = options.shared?.get('elegantEnvironment') as
          | WebGLRenderTarget
          | undefined
        if (!env) {
          env = studioEnvironment(renderer)
          if (options.shared) options.shared.set('elegantEnvironment', env)
          else own(env)
        }
        lightSet(a, env)
        if (stage >= 5) {
          composer = own(new EffectComposer(renderer))
          composer.addPass(own(new RenderPass(scene, camera)))
          if (id === 'silk') {
            a.bokeh = bokeh = own(
              new BokehPass(scene, camera, {
                focus: spec.shot.distance,
                aperture: 0.00016,
                maxblur: 0.002,
              }),
            )
            composer.addPass(bokeh)
          }
          bloom = own(new UnrealBloomPass(new Vector2(1, 1), 0.18, 0.28, 1.0))
          composer.addPass(bloom)
          own(bloom.materialHighPassFilter)
          finish = own(new ShaderPass(finishShader))
          composer.addPass(finish)
          composer.addPass(own(new OutputPass()))
        }
        if (stage === 1) {
          const m = own(
              new MeshPhysicalMaterial({
                metalness: 0.18,
                roughness: 0.27,
                clearcoat: 0.3,
              }),
            ),
            ball = new Mesh(own(new SphereGeometry(0.9, 56, 32)), m)
          scene.add(ball)
          advance = (_dt, t) => {
            m.color.copy(primary)
            ball.position.y = 0.018 * Math.sin(t * 0.15)
          }
        } else advance = builders[id](a)
        initialized = true
        pixelsW = pixelsH = 0
        api.resize(container.clientWidth || 640, container.clientHeight || 360)
      } catch (error) {
        api.dispose()
        throw error
      }
    },
    update(dt, time, audio) {
      if (!initialized || document.hidden) return
      if (!options.externalSizing) {
        slow = dt > 0.02 ? slow + dt : Math.max(0, slow - dt)
        if (slow > 1.2 && scale > 0.55) {
          scale = Math.max(0.55, scale * 0.85)
          slow = 0
          surfaceSize()
        }
      }
      dt = MathUtils.clamp(dt, 0, 0.1)
      paletteTime = Math.min(1.2, paletteTime + dt)
      const k = MathUtils.smoothstep(paletteTime, 0, 1.2)
      primary.lerpColors(oldA, newA, k)
      accent.lerpColors(oldB, newB, k)
      orbit!.update(dt, params.orbit ?? 0.3)
      if (bokeh) {
        bokeh.enabled = params.depth > 0.001
        bokeh.materialBokeh.uniforms.focus.value = orbit!.controls.getDistance()
        bokeh.materialBokeh.uniforms.maxblur.value = 0.0045 * params.depth
      }
      if (finish) finish.uniforms.time.value = time
      if (bloom) bloom.enabled = params.bloom !== 0
      advance!(dt, time, stage >= 4 ? audio : neutral)
      if (composer) composer.render(dt)
      else renderer!.render(scene, camera)
    },
    resize(w, h) {
      width = Math.max(1, w)
      height = Math.max(1, h)
      surfaceSize()
    },
    getParamSchema() {
      return spec.params.map((p) => ({
        key: p.key,
        label: p.zh,
        min: p.min,
        max: p.max,
        step: p.step,
        default: p.initial,
      }))
    },
    setPalette(colors) {
      oldA.copy(primary)
      oldB.copy(accent)
      newA.copy(pigment(colors[0] || fallbackColors[0], false))
      newB.copy(pigment(colors[1] || fallbackColors[1], true))
      paletteTime = 0
    },
    setParams(values) {
      for (const p of spec.params) {
        const n = values[p.key]
        params[p.key] = Number.isFinite(n)
          ? MathUtils.clamp(
              p.min + Math.round((n - p.min) / p.step) * p.step,
              p.min,
              p.max,
            )
          : (params[p.key] ?? p.initial)
      }
      if (values.bloom !== undefined) params.bloom = values.bloom
    },
    resetView() {
      orbit?.resetView()
    },
    setInteractive(enabled) {
      interactive = enabled
      orbit?.setInteractive(enabled)
    },
    dispose() {
      orbit?.dispose()
      orbit = undefined
      scene?.clear()
      for (let i = owned.length - 1; i >= 0; i--) owned[i].dispose()
      owned.length = 0
      if (renderer) {
        renderer.setRenderTarget(null)
        renderer.toneMapping = previousTone
        renderer.toneMappingExposure = previousExposure
        renderer.outputColorSpace = previousColor
        renderer.transmissionResolutionScale = previousTransmission
        renderer.renderLists.dispose()
        renderer.resetState()
        if (!options.shared) {
          renderer.dispose()
          if (ownedCanvas) renderer.forceContextLoss()
        }
      }
      ownedCanvas?.remove()
      ownedCanvas = undefined
      scale = 1
      slow = 0
      initialized = false
      renderer = undefined
      composer = undefined
      bokeh = undefined
      bloom = undefined
      finish = undefined
      advance = undefined
    },
  }
  return api
}
