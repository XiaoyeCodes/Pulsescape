import type { Color, Scene, PerspectiveCamera, WebGLRenderer } from 'three'
import type { BokehPass } from 'three/addons/postprocessing/BokehPass.js'
import type { AudioFrame } from './audio'
export type { AudioFrame } from './audio'
export interface EffectModule {
  init(
    container: HTMLElement,
    opts: { palette: string[]; params: Record<string, number> },
  ): void
  update(dt: number, time: number, audio: AudioFrame): void
  resize(width: number, height: number): void
  setPalette(colors: string[]): void
  setParams(p: Record<string, number>): void
  getParamSchema(): Array<{
    key: string
    label: string
    min: number
    max: number
    step: number
    default: number
  }>
  dispose(): void
  resetView(): void
  setInteractive(enabled: boolean): void
}
export interface Atelier {
  scene: Scene
  camera: PerspectiveCamera
  renderer: WebGLRenderer
  primary: Color
  accent: Color
  params: Record<string, number>
  stage: number
  own<T extends { dispose(): void }>(object: T): T
  bokeh?: BokehPass
}
export type Advance = (dt: number, time: number, audio: AudioFrame) => void
