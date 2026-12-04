import { create } from 'zustand'
import { descriptor } from '../visuals/core/catalog'
import { elegantDefinition } from '../visuals/elegant/spec'
import { defaults } from '../visuals/core/types'
export type Post = 'bloom' | 'chroma' | 'grain' | 'crt' | 'trails'
export type Engine = 'native' | 'three' | 'elegant'
export type StudioState = {
  engine: Engine
  effect: string
  palette: string
  values: Record<string, number>
  post: Record<Post, boolean>
  reduced: boolean
  auto: boolean
  bars: number
}
export const useStudio = create<StudioState>(() => ({
  engine: 'native',
  effect: 'terrain',
  palette: 'ember',
  values: defaults(descriptor('terrain').params),
  post: { bloom: true, chroma: false, grain: false, crt: false, trails: false },
  reduced:
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches,
  auto: false,
  bars: 8,
}))
export const studio = useStudio.getState
export function selectEffect(id: string) {
  const p = descriptor(id)
  const engine = elegantDefinition(p.id)
    ? 'elegant'
    : studio().engine === 'elegant'
      ? 'three'
      : studio().engine
  useStudio.setState({ engine, effect: p.id, values: defaults(p.params) })
}
