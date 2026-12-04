import type { VisualPreset, RenderContext } from './types'
import { descriptor } from './catalog'
import { sceneColors } from './color'
import { studio, useStudio } from '../../store/studio'
import { selected } from '../../store/player'
import { analysis, frameFeatures } from '../../audio/analysis-link'
import { VJ } from './vj'
import { MotionLimiter } from './motion'
export let output: HTMLCanvasElement | undefined
export const renderStats = {
  fallback: false,
  contexts: 0,
  livePresets: 0,
  switches: 0,
  scale: 1,
}
const atelierColors = ['#ff7a3d', '#98a9b2'] as const
function canvas() {
  return document.createElement('canvas')
}
export class VisualEngine {
  private active?: VisualPreset
  private layer?: HTMLCanvasElement
  private ticket = 0
  private raf = 0
  private stop: () => void
  private observer: ResizeObserver
  private w = 1
  private h = 1
  private last = 0
  private frames = 0
  private elapsed = 0
  private disposed = false
  private shared = new Map<string, { dispose(): void }>()
  private motion = new MotionLimiter()
  private vj = new VJ()
  private g: CanvasRenderingContext2D
  private gpu = canvas()
  private flat = canvas()
  private snapshot = canvas()
  private bloom = canvas()
  private tint = canvas()
  private transition = -1
  private pattern?: CanvasPattern
  private scale = 1
  private slow = 0
  private recovered = true
  constructor(
    readonly screen: HTMLCanvasElement,
    private onFallback?: (active: boolean) => void,
  ) {
    output = screen
    this.g = screen.getContext('2d', { alpha: false })!
    this.gpu.addEventListener('webglcontextlost', this.lost)
    this.gpu.addEventListener('webglcontextrestored', this.restored)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(screen)
    this.resize()
    void this.switch()
    this.stop = useStudio.subscribe((s, old) => {
      if (s.effect !== old.effect || s.engine !== old.engine) void this.switch()
    })
    this.raf = requestAnimationFrame(this.frame)
  }
  private lost = (e: Event) => {
    e.preventDefault()
    this.recovered = false
    void this.switch()
  }
  private restored = () => {
    this.shared.get('elegantEnvironment')?.dispose()
    this.shared.delete('elegantEnvironment')
    this.recovered = true
    void this.switch()
  }
  private resize() {
    const rect = this.screen.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * this.scale
    this.w = Math.max(2, Math.round(rect.width * dpr))
    this.h = Math.max(2, Math.round(rect.height * dpr))
    this.screen.width = this.w
    this.screen.height = this.h
    this.active?.resize(this.w, this.h)
    analysis.width = this.w
    analysis.height = this.h
    renderStats.scale = this.scale
    this.bloom.width = Math.max(2, Math.round(this.w / 10))
    this.bloom.height = Math.max(2, Math.round(this.h / 10))
    this.tint.width = this.w >> 1 || 1
    this.tint.height = this.h >> 1 || 1
  }
  private release() {
    if (this.active) {
      this.active.dispose()
      this.active = undefined
      renderStats.livePresets--
    }
    this.layer = undefined
  }
  private async switch() {
    const ticket = ++this.ticket,
      entry = descriptor(studio().effect),
      engine = studio().engine
    const presetFactory =
      engine === 'three'
        ? (await import('../presets/three')).createThreePreset.bind(
            null,
            entry.id,
          )
        : (await entry.load()).default
    if (this.disposed || ticket !== this.ticket) return
    if (this.active) {
      this.snapshot.width = this.w
      this.snapshot.height = this.h
      this.snapshot.getContext('2d')!.drawImage(this.screen, 0, 0)
      this.transition = performance.now()
    }
    this.release()
    let preset = presetFactory(),
      layer = preset.renderer === 'webgl' ? this.gpu : this.flat
    const initialValues = studio().values
    const context = (c: HTMLCanvasElement): RenderContext => ({
      canvas: c,
      surface: this.screen,
      bloom: () => studio().post.bloom,
      shared: this.shared,
      values: () =>
        studio().effect === entry.id ? studio().values : initialValues,
      colors: () =>
        engine === 'elegant' && studio().palette === 'ember'
          ? atelierColors
          : sceneColors(studio().palette, studio().values.tint),
      text: () => [selected()?.title ?? 'Pulsescape', selected()?.artist ?? ''],
      reduced: () => studio().reduced,
    })
    try {
      if (!this.recovered && preset.renderer === 'webgl')
        throw Error('Context unavailable')
      preset.init(context(layer))
      renderStats.fallback = false
      if (preset.renderer === 'webgl') renderStats.contexts = 1
    } catch {
      preset.dispose()
      if (this.disposed || ticket !== this.ticket) return
      const fallback = await import('../presets/spectra')
      if (this.disposed || ticket !== this.ticket) return
      preset = fallback.default()
      layer = this.flat
      preset.init(context(layer))
      renderStats.fallback = true
    }
    this.layer = layer
    this.active = preset
    preset.resize(this.w, this.h)
    renderStats.livePresets++
    renderStats.switches++
    this.screen.dataset.effect = entry.id
    this.screen.dataset.renderer = preset.renderer
    this.screen.dataset.engine = renderStats.fallback
      ? 'canvas2d'
      : engine !== 'native' || entry.id === 'sphere'
        ? 'three'
        : preset.renderer
    this.onFallback?.(renderStats.fallback)
  }
  private post(now: number) {
    const g = this.g,
      s = studio(),
      p = s.post
    const classic = s.engine !== 'elegant'
    if (classic && p.bloom) {
      const b = this.bloom.getContext('2d')!
      b.drawImage(this.layer!, 0, 0, this.bloom.width, this.bloom.height)
      g.globalCompositeOperation = 'screen'
      g.globalAlpha = 0.2
      g.drawImage(this.bloom, 0, 0, this.w, this.h)
      g.globalAlpha = 1
      g.globalCompositeOperation = 'source-over'
    }
    if (classic && p.chroma) {
      const c = this.tint.getContext('2d')!
      c.drawImage(this.layer!, 0, 0, this.tint.width, this.tint.height)
      c.globalCompositeOperation = 'multiply'
      c.fillStyle = '#f31b58'
      c.fillRect(0, 0, this.tint.width, this.tint.height)
      c.globalCompositeOperation = 'source-over'
      g.globalCompositeOperation = 'screen'
      g.globalAlpha = 0.55
      g.drawImage(this.tint, Math.max(2, this.w * 0.005), 0, this.w, this.h)
      g.globalAlpha = 1
      g.globalCompositeOperation = 'source-over'
    }
    if (classic && p.crt) {
      g.fillStyle = '#0004'
      for (let y = 0; y < this.h; y += 4) g.fillRect(0, y, this.w, 1)
    }
    if (classic && p.grain) {
      if (!this.pattern) {
        const grain = canvas()
        grain.width = grain.height = 64
        const c = grain.getContext('2d')!,
          data = c.createImageData(64, 64)
        for (let i = 0; i < data.data.length; i += 4) {
          data.data[i + 3] = Math.random() * 40
          data.data[i] =
            data.data[i + 1] =
            data.data[i + 2] =
              Math.random() > 0.5 ? 255 : 0
        }
        c.putImageData(data, 0, 0)
        this.pattern = g.createPattern(grain, 'repeat')!
      }
      g.save()
      const offset = s.reduced ? 0 : Math.floor(now / 80) % 64
      g.translate(-offset, 0)
      g.fillStyle = this.pattern
      g.fillRect(0, 0, this.w + 64, this.h)
      g.restore()
    }
    if (this.transition >= 0) {
      const u = (now - this.transition) / 800
      if (u < 1) {
        g.globalAlpha = Math.max(0, 1 - u)
        g.drawImage(this.snapshot, 0, 0, this.w, this.h)
        g.globalAlpha = 1
      } else this.transition = -1
    }
  }
  private frame = (now: number) => {
    if (this.disposed) return
    if (document.hidden) {
      this.last = 0
      this.raf = requestAnimationFrame(this.frame)
      return
    }
    const realDt = (now - (this.last || now)) / 1000,
      dt = Math.min(0.1, realDt)
    this.last = now
    this.frames++
    this.elapsed += realDt
    if (this.elapsed >= 1) {
      analysis.fps = this.frames / this.elapsed
      this.frames = 0
      this.elapsed = 0
      this.slow = analysis.fps < 55 ? this.slow + 1 : 0
      if (this.slow >= 2 && this.scale > 0.52) {
        this.scale = Math.max(0.5, this.scale * 0.84)
        this.resize()
        this.slow = 0
      }
    }
    const start = performance.now()
    if (this.active && this.layer && this.screen.clientWidth) {
      const f = frameFeatures()
      this.active.update(
        studio().reduced ? this.motion.filter(f, dt, now / 1000) : f,
        dt,
      )
      this.active.render()
      this.g.globalAlpha =
        studio().engine !== 'elegant' && studio().post.trails ? 0.28 : 1
      this.g.drawImage(this.layer, 0, 0, this.w, this.h)
      this.g.globalAlpha = 1
      this.post(now)
      this.vj.frame(now)
    }
    analysis.frameMs = performance.now() - start
    this.raf = requestAnimationFrame(this.frame)
  }
  dispose() {
    this.disposed = true
    this.ticket++
    cancelAnimationFrame(this.raf)
    this.stop()
    this.observer.disconnect()
    this.release()
    for (const resource of this.shared.values()) resource.dispose()
    this.shared.clear()
    this.gpu.removeEventListener('webglcontextlost', this.lost)
    this.gpu.removeEventListener('webglcontextrestored', this.restored)
    if (renderStats.contexts)
      this.gpu
        .getContext('webgl2')
        ?.getExtension('WEBGL_lose_context')
        ?.loseContext()
    renderStats.contexts = 0
    if (output === this.screen) output = undefined
  }
}
