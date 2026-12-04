import { expect, it } from 'vitest'
import { silence, bandNames } from '../../src/audio/analysis/features'
import { catalog } from '../../src/visuals/core/catalog'
import { defaults } from '../../src/visuals/core/types'
import { createThreePreset } from '../../src/visuals/presets/three'
import { palettes } from '../../src/visuals/palettes'

it('draws ten distinct Three.js scenes and responds to changes in the audio signal', () => {
  const canvas = document.createElement('canvas')
  const sample = document.createElement('canvas')
  sample.width = 90
  sample.height = 54
  const ctx = sample.getContext('2d', { willReadFrequently: true })!
  const shared = new Map<string, { dispose(): void }>()
  const signatures = new Set<string>()
  const readPixels = () => {
    ctx.drawImage(canvas, 0, 0, sample.width, sample.height)
    return ctx.getImageData(0, 0, sample.width, sample.height).data
  }
  try {
    const draw = (entry: (typeof catalog)[number], signal: boolean) => {
      const preset = createThreePreset(entry.id),
        values = defaults(entry.params)
      let reduced = false
      preset.init({
        canvas,
        shared,
        values: () => values,
        reduced: () => reduced,
        colors: () => palettes[1].colors,
        text: () => ['Neon Drift', 'Pulsescape'],
      })
      try {
        preset.resize(240, 144)
        const frame = silence()
        if (signal) {
          frame.rms = 0.75
          frame.spectrum.fill(0.8)
          for (let i = 0; i < frame.waveform.length; i++)
            frame.waveform[i] = 0.7 * Math.sin(i * 0.11)
          for (const band of bandNames) frame.bands[band] = 0.8
          frame.bpm = 128
          frame.bpmConfidence = 0.9
        }
        // Both runs start with a fresh scene and advance by identical time steps.
        for (let step = 0; step < 18; step++) {
          frame.beat = frame.kick = signal && step % 8 === 0
          frame.barPhase = signal ? (step % 16) / 16 : 0
          preset.update(frame, 0.04)
        }
        preset.render()
        const pixels = readPixels()
        for (const param of entry.params) values[param.key] = param.min
        reduced = true
        preset.update(frame, 0.05)
        preset.render()
        expect(canvas.getContext('webgl2')!.getError(), entry.id).toBe(0)
        return pixels
      } finally {
        preset.dispose()
      }
    }
    for (const entry of catalog) {
      const quiet = draw(entry, false),
        loud = draw(entry, true)
      const changed = loud.reduce(
        (n, value, i) => n + Number(Math.abs(value - quiet[i]) > 3),
        0,
      )
      expect(changed, entry.id).toBeGreaterThan(10)
      signatures.add(Array.from(loud).join(','))
    }
    expect(signatures.size).toBe(10)
    expect(shared.size).toBe(1)
  } finally {
    for (const resource of shared.values()) resource.dispose()
    canvas
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext()
  }
  expect(() => createThreePreset('unknown')).toThrow()
})
