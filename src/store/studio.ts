import { create } from 'zustand'
import { descriptor } from '../visuals/core/catalog'
import { defaults } from '../visuals/core/types'
export type Post = 'bloom' | 'chroma' | 'grain' | 'crt' | 'trails'
export type StudioState = {
  effect: string
  palette: string
  values: Record<string, number>
  post: Record<Post, boolean>
  reduced: boolean
  auto: boolean
  bars: number
}
export const useStudio = create<StudioState>(() => ({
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
  useStudio.setState({ effect: p.id, values: defaults(p.params) })
}
