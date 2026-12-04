import { descriptor } from '../core/catalog'
import type { RenderContext, VisualPreset } from '../core/types'
import { silence } from '../../audio/analysis/features'
export function canvasPreset(id: string): VisualPreset {
  let ctx: RenderContext,
    g: CanvasRenderingContext2D,
    f = silence(),
    time = 0,
    w = 1,
    h = 1
  const caps = new Float32Array(96)
  return {
    ...descriptor(id),
    init(c) {
      ctx = c
      g = c.canvas.getContext('2d', { alpha: false })!
    },
    resize(width, height) {
      w = width
      h = height
      ctx.canvas.width = w
      ctx.canvas.height = h
    },
    update(feat, dt) {
      f = feat
      time += dt * ctx.values().speed * (ctx.reduced() ? 0.3 : 1)
    },
    render() {
      const p = ctx.values(),
        colors = ctx.colors(),
        mid = h * 0.5,
        t = time,
        quiet = f.rms < 0.001,
        level = f.rms * p.intensity
      g.fillStyle = id === 'scope' ? 'rgba(12,12,16,.17)' : '#0c0c10'
      g.fillRect(0, 0, w, h)
      const glow = g.createRadialGradient(
        w * 0.5,
        mid,
        2,
        w * 0.5,
        mid,
        w * 0.54,
      )
      glow.addColorStop(0, colors[0] + '15')
      glow.addColorStop(1, 'transparent')
      g.fillStyle = glow
      g.fillRect(0, 0, w, h)
      const grad = g.createLinearGradient(w * 0.12, 0, w * 0.88, h * 0.45)
      grad.addColorStop(0, colors[0])
      grad.addColorStop(0.53, colors[1])
      grad.addColorStop(1, colors[2])
      g.fillStyle = grad
      g.strokeStyle = grad
      g.lineCap = 'round'
      if (id === 'spectra') {
        const bw = (w * 0.84) / 72
        for (let i = 0; i < 72; i++) {
          const x = w * 0.08 + i * bw,
            k = Math.floor((p.mirror ? Math.abs(i - 35.5) / 36 : i / 72) * 63)
          const idle =
            0.13 +
            0.22 *
              Math.abs(Math.sin(k * 0.12 + t) * Math.cos(k * 0.34 - t * 0.3))
          const val = quiet ? idle : f.spectrum[k]
          const size = Math.max(
            2,
            Math.min(0.44, (val * (0.5 + level) + 0.014) * p.intensity) * h,
          )
          caps[i] = Math.max(size, caps[i] - h * 0.003 * p.speed)
          g.beginPath()
          g.roundRect(
            x,
            mid - size,
            bw * 0.64,
            size * (p.mirror ? 1.55 : 1),
            bw * 0.28,
          )
          g.fill()
          g.fillRect(x, mid - caps[i] - 4, bw * 0.64, 2)
        }
      } else if (id === 'orbit') {
        const n = p.rays,
          r =
            h *
            (0.2 + 0.025 * level + 0.012 * (1 - f.beatPhase) * f.bpmConfidence)
        g.lineWidth = Math.max(1, w / 800)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + t * 0.16,
            amp = quiet
              ? 0.18 + 0.24 * Math.abs(Math.sin(a * 3 + t) * Math.cos(a * 7))
              : f.spectrum[Math.floor((i / n) * 63)]
          const end = r + (0.022 + amp * 0.27 * p.intensity) * h
          g.beginPath()
          g.moveTo(w / 2 + Math.cos(a) * r, mid + Math.sin(a) * r)
          g.lineTo(w / 2 + Math.cos(a) * end, mid + Math.sin(a) * end)
          g.stroke()
        }
        g.beginPath()
        g.arc(w / 2, mid, r * 0.94, 0, 2 * Math.PI)
        g.stroke()
      } else if (id === 'scope') {
        g.lineWidth = Math.max(1.1, w / 570)
        g.beginPath()
        for (let i = 0; i <= 650; i++) {
          const a = (i / 650) * Math.PI * 2,
            signal = f.waveform[i % 256]
          const x =
              w / 2 +
              w *
                0.34 *
                Math.sin(a * p.lobes + t + 0.35 * signal * p.intensity),
            y =
              mid +
              h *
                0.31 *
                Math.sin(a * 2 + 0.6 * Math.sin(t * 0.4) + signal * 0.45)
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.stroke()
      } else {
        const [title, artist] = ctx.text()
        g.textAlign = 'center'
        const size =
          Math.min(h * 0.22, (w * 1.45) / Math.max(5, title.length)) *
          (1 + 0.065 * (1 - f.beatPhase) * f.bpmConfidence * p.intensity)
        g.save()
        g.translate(w / 2, mid + Math.sin(t) * h * 0.025)
        g.rotate(Math.sin(t * 0.3) * 0.018)
        g.font = '800 ' + size + 'px Bahnschrift, sans-serif'
        g.fillText(title, 0, 0, w * 0.9)
        g.font = '500 ' + Math.max(12, size * 0.23) + 'px monospace'
        g.fillText(artist.toUpperCase(), 0, size * 0.5, w * 0.8)
        g.restore()
      }
    },
    dispose() {
      caps.fill(0)
    },
  }
}
