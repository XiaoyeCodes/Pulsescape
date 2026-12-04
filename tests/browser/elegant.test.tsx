import { it, expect } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { createElegantEffect } from '../../src/visuals/elegant/module'
import { definitions } from '../../src/visuals/elegant/spec'
import { StudioOrbit } from '../../src/visuals/elegant/orbit'
import {
  createAudioAnalyser,
  Envelope,
  silentFrame,
} from '../../src/visuals/elegant/audio'
import type { ElegantId } from '../../src/visuals/elegant/spec'
it('renders every elegant subject in silence and responds to actual scene inputs at equal clock times', () => {
  const canvas = document.createElement('canvas'),
    host = document.createElement('div'),
    sample = document.createElement('canvas')
  host.append(canvas)
  const shared = new Map<string, { dispose(): void }>()
  sample.width = 192
  sample.height = 108
  const ctx = sample.getContext('2d', { willReadFrequently: true })!
  function read(id: ElegantId, loud: boolean) {
    const effect = createElegantEffect(id, {
        canvas,
        shared,
        externalSizing: true,
      }),
      frame = silentFrame()
    effect.setInteractive(false)
    try {
      effect.init(host, { palette: ['#ff7a3d', '#98a9b2'], params: {} })
      effect.resize(320, 180)
      expect(effect.getParamSchema().length).toBeGreaterThanOrEqual(5)
      if (loud) {
        frame.bass = 0.8
        frame.mid = 0.6
        frame.high = 0.7
        frame.energy = 0.65
        frame.beatStrength = 0.85
        frame.spectrum.fill(0.7)
      }
      for (let i = 0; i < 12; i++) {
        frame.beat = loud && i === 4
        effect.update(0.06, i * 0.06, frame)
      }
      ctx.drawImage(canvas, 0, 0, 192, 108)
      const result = ctx.getImageData(0, 0, 192, 108).data
      effect.setPalette(['#7379b8', '#ab9d8d', '#ff0000'])
      const p = effect.getParamSchema()[0]
      effect.setParams({ [p.key]: p.min, bloom: 0 })
      effect.setInteractive(true)
      effect.resetView()
      effect.update(0.08, 1, frame)
      expect(canvas.getContext('webgl2')!.getError(), id).toBe(0)
      return result
    } finally {
      effect.dispose()
    }
  }
  const signatures = new Set<string>()
  try {
    for (const d of definitions) {
      const idle = read(d.id, false),
        audio = read(d.id, true)
      let changed = 0,
        dark = 0,
        bright = 0
      for (let i = 0; i < idle.length; i += 4) {
        const value = Math.max(idle[i], idle[i + 1], idle[i + 2])
        if (value < 48) dark++
        if (value > 60) bright++
        if (
          Math.abs(idle[i] - audio[i]) +
            Math.abs(idle[i + 1] - audio[i + 1]) +
            Math.abs(idle[i + 2] - audio[i + 2]) >
          2
        )
          changed++
      }
      expect(changed, d.id + ' signal response').toBeGreaterThan(5)
      expect(bright, d.id + ' visible subject').toBeGreaterThan(5)
      expect(
        dark / (idle.length / 4),
        d.id + ' negative space',
      ).toBeGreaterThan(0.4)
      signatures.add(Array.from(idle).join(','))
    }
    expect(signatures.size).toBe(5)
  } finally {
    for (const r of [...shared.values()].reverse()) r.dispose()
    canvas
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext()
  }
}, 90000)
it('bounds panning and restores the camera with the specified delay and easing', () => {
  const canvas = document.createElement('canvas'),
    camera = new PerspectiveCamera(),
    orbit = new StudioOrbit(camera, canvas, definitions[0].shot),
    c = orbit.controls,
    home = camera.position.clone()
  try {
    c.dispatchEvent({ type: 'start' })
    expect(canvas.style.cursor).toBe('grabbing')
    c.target.set(2, 2, 2)
    c.dispatchEvent({ type: 'change' })
    expect(c.target.length()).toBeLessThan(0.5)
    c.dispatchEvent({ type: 'end' })
    for (let i = 0; i < 39; i++) orbit.update(0.1, 0.3)
    expect(c.autoRotate).toBe(false)
    for (let i = 0; i < 9; i++) orbit.update(0.1, 0.3)
    expect(c.autoRotateSpeed).toBeGreaterThan(0)
    expect(c.autoRotateSpeed).toBeLessThan(0.3)
    camera.position.set(-2, 1, -2)
    c.update()
    canvas.dispatchEvent(new MouseEvent('dblclick'))
    orbit.update(0.1, 0.3)
    expect(camera.position.distanceTo(home)).toBeGreaterThan(1)
    for (let i = 0; i < 12; i++) orbit.update(0.1, 0.3)
    expect(camera.position.distanceTo(home)).toBeLessThan(0.001)
    expect(c.target.distanceTo(new Vector3())).toBeLessThan(0.001)
    orbit.setInteractive(false)
    expect(c.enabled).toBe(false)
  } finally {
    orbit.dispose()
  }
  expect(canvas.style.cursor).toBe('')
})
it('analyzes a real audio node with a zero-gain output and smooth attack and release', async () => {
  const env = new Envelope(),
    input = silentFrame()
  input.bass = 1
  expect(env.update(input, 0.12).bass).toBeCloseTo(1 - Math.exp(-1))
  input.bass = 0
  expect(env.update(input, 0.8).bass).toBeCloseTo((1 - Math.exp(-1)) / Math.E)
  const ctx = new AudioContext(),
    osc = ctx.createOscillator()
  osc.frequency.value = 110
  const a = createAudioAnalyser(osc)
  osc.start()
  await ctx.resume()
  try {
    await new Promise((r) => setTimeout(r, 160))
    const f = a.read(0.12)
    expect(f.energy).toBeGreaterThan(0.1)
    expect(f.bass).toBeGreaterThan(f.high)
    expect(f.spectrum).toHaveLength(64)
  } finally {
    osc.stop()
    a.dispose()
    await ctx.close()
  }
})
