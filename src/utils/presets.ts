import { descriptor, allEffects } from '../visuals/core/catalog'
import { elegantDefinition } from '../visuals/elegant/spec'
import { cleanParams } from '../visuals/core/types'
import { palettes } from '../visuals/palettes'
import { studio, useStudio, type Engine, type Post } from '../store/studio'
export interface SceneConfig {
  v: 1
  engine: Engine
  effect: string
  palette: string
  values: Record<string, number>
  post: Record<Post, boolean>
}
export interface SavedPreset {
  name: string
  scene: SceneConfig
}
const storageKey = 'pulsescape.presets.v1'
export function currentConfig(): SceneConfig {
  const { engine, effect, palette, values, post } = studio()
  return {
    v: 1,
    engine,
    effect,
    palette,
    values: { ...values },
    post: { ...post },
  }
}
function record(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
export function parseConfig(raw: unknown): SceneConfig {
  if (
    !record(raw) ||
    raw.v !== 1 ||
    (raw.engine !== undefined &&
      raw.engine !== 'native' &&
      raw.engine !== 'elegant' &&
      raw.engine !== 'three') ||
    !allEffects.some((d) => d.id === raw.effect) ||
    (raw.engine === 'elegant' && !elegantDefinition(String(raw.effect))) ||
    !palettes.some((p) => p.id === raw.palette)
  )
    throw Error('Invalid preset')
  const def = descriptor(raw.effect as string),
    input = record(raw.post) ? raw.post : {}
  const post = Object.fromEntries(
    ['bloom', 'chroma', 'grain', 'crt', 'trails'].map((k) => [
      k,
      typeof input[k] === 'boolean' ? input[k] : k === 'bloom',
    ]),
  ) as Record<Post, boolean>
  return {
    v: 1,
    engine: elegantDefinition(def.id)
      ? 'elegant'
      : raw.engine === 'three'
        ? 'three'
        : 'native',
    effect: def.id,
    palette: raw.palette as string,
    values: cleanParams(def.params, record(raw.values) ? raw.values : {}),
    post,
  }
}
export function applyConfig(v: unknown) {
  const { engine, effect, palette, values, post } = parseConfig(v)
  useStudio.setState({ engine, effect, palette, values, post })
}
export function toHash(scene: SceneConfig) {
  return '#scene=' + encodeURIComponent(JSON.stringify(scene))
}
export function fromHash(hash: string) {
  if (!hash.startsWith('#scene=')) return null
  if (hash.length > 10000) throw Error('Preset too large')
  return parseConfig(JSON.parse(decodeURIComponent(hash.slice(7))))
}
export function parseSaved(input: unknown) {
  if (!record(input) || typeof input.name !== 'string' || !input.name.trim())
    throw Error('Invalid name')
  return {
    name: input.name.trim().slice(0, 64),
    scene: parseConfig(input.scene),
  }
}
export function savedPresets(): SavedPreset[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
    return Array.isArray(v) ? v.map(parseSaved) : []
  } catch {
    return []
  }
}
export function savePreset(input: SavedPreset) {
  const item = parseSaved(input),
    items = savedPresets().filter((p) => p.name !== item.name)
  localStorage.setItem(storageKey, JSON.stringify([...items, item]))
  return item
}
export function deletePreset(name: string) {
  localStorage.setItem(
    storageKey,
    JSON.stringify(savedPresets().filter((p) => p.name !== name)),
  )
}
