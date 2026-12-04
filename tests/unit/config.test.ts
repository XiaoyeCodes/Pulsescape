import { it, expect, vi } from 'vitest'
import {
  currentConfig,
  toHash,
  fromHash,
  parseConfig,
  applyConfig,
  parseSaved,
  savePreset,
  savedPresets,
  deletePreset,
} from '../../src/utils/presets'
import { catalog, descriptor } from '../../src/visuals/core/catalog'
import { cleanParams, defaults } from '../../src/visuals/core/types'
import { getPalette, palettes } from '../../src/visuals/palettes'
import { studio, selectEffect } from '../../src/store/studio'
it('validates every parameter schema, palette and effect', () => {
  expect(new Set(catalog.map((p) => p.id)).size).toBe(10)
  for (const p of catalog) {
    selectEffect(p.id)
    expect(studio().values).toEqual(defaults(p.params))
    expect(
      cleanParams(p.params, { speed: Infinity, intensity: -12 }).intensity,
    ).toBe(0.2)
  }
  expect(getPalette('missing')).toBe(palettes[0])
  expect(palettes.length).toBe(8)
  expect(descriptor('bad')).toBe(catalog[0])
  for (const p of palettes)
    expect(p.colors.every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true)
})
it('round trips share links and rejects damaged payloads', () => {
  const config = currentConfig()
  expect(fromHash(toHash(config))).toEqual(config)
  applyConfig(config)
  expect(() => parseConfig({ v: 2 })).toThrow()
  expect(fromHash('#other')).toBe(null)
  expect(() => fromHash('#scene=' + 'a'.repeat(11000))).toThrow()
  expect(() => fromHash('#scene=%')).toThrow()
  const c = parseConfig({ ...config, post: null, values: null })
  expect(c.post.bloom).toBe(true)
  expect(() => parseSaved(null)).toThrow()
  expect(() => parseSaved({ name: ' ' })).toThrow()
})
it('stores, replaces and deletes validated user presets', () => {
  let data: string | null = null
  vi.stubGlobal('localStorage', {
    getItem: () => data,
    setItem: (_: string, v: string) => {
      data = v
    },
  })
  const item = { name: '  Studio ', scene: currentConfig() }
  savePreset(item)
  savePreset(item)
  expect(savedPresets()).toHaveLength(1)
  expect(savedPresets()[0].name).toBe('Studio')
  deletePreset('Studio')
  expect(savedPresets()).toEqual([])
  data = 'garbage'
  expect(savedPresets()).toEqual([])
  data = '{}'
  expect(savedPresets()).toEqual([])
  vi.unstubAllGlobals()
})
it('restores the Three.js engine and opens scenes from before engine selection', () => {
  const original = currentConfig()
  try {
    applyConfig({ ...original, effect: 'orbit', engine: 'three' })
    expect(fromHash(toHash(currentConfig()))?.engine).toBe('three')
    expect(
      parseSaved({ name: 'Orbit', scene: currentConfig() }).scene.engine,
    ).toBe('three')
    const legacy = { ...original, engine: undefined }
    applyConfig(JSON.parse(JSON.stringify(legacy)))
    expect(studio().engine).toBe('native')
    expect(() => parseConfig({ ...original, engine: 'bad' })).toThrow()
  } finally {
    applyConfig(original)
  }
})
