import { speed, intensity, type Descriptor, type Param } from './types'
import { elegantCatalog } from '../elegant/spec'
const count = (
  key: string,
  name: string,
  zh: string,
  min: number,
  max: number,
  initial: number,
): Param => ({ key, name, zh, min, max, initial, step: 1 })
export const catalog: Descriptor[] = [
  {
    id: 'terrain',
    name: 'Terrain Wave',
    zh: '地形波',
    renderer: 'webgl',
    params: [
      speed,
      intensity,
      count('lines', 'Ridge density', '山脊密度', 32, 120, 88),
    ],
    load: () => import('../presets/terrain'),
  },
  {
    id: 'spectra',
    name: 'Spectrum Bars',
    zh: '频谱柱',
    renderer: 'canvas2d',
    params: [speed, intensity, count('mirror', 'Mirror', '镜像', 0, 1, 1)],
    load: () => import('../presets/spectra'),
  },
  {
    id: 'orbit',
    name: 'Orbital Ring',
    zh: '频谱环',
    renderer: 'canvas2d',
    params: [
      speed,
      intensity,
      count('rays', 'Radial lines', '放射线', 64, 240, 160),
    ],
    load: () => import('../presets/orbit'),
  },
  {
    id: 'scope',
    name: 'Phase Scope',
    zh: '相位示波器',
    renderer: 'canvas2d',
    params: [speed, intensity, count('lobes', 'Harmonics', '谐波数', 2, 9, 3)],
    load: () => import('../presets/scope'),
  },
  {
    id: 'particles',
    name: 'Particle Field',
    zh: '粒子星云',
    renderer: 'webgl',
    params: [
      speed,
      intensity,
      count('particles', 'Particles', '粒子数量', 1000, 100000, 100000),
    ],
    load: () => import('../presets/particles'),
  },
  {
    id: 'tunnel',
    name: 'Neon Tunnel',
    zh: '霓虹隧道',
    renderer: 'webgl',
    params: [
      speed,
      intensity,
      count('sides', 'Tunnel sides', '隧道边数', 3, 12, 6),
    ],
    load: () => import('../presets/tunnel'),
  },
  {
    id: 'fluid',
    name: 'Ink Flow',
    zh: '流动墨水',
    renderer: 'webgl',
    params: [
      speed,
      intensity,
      count('pressure', 'Pressure iterations', '压力迭代', 2, 14, 6),
    ],
    load: () => import('../presets/fluid'),
  },
  {
    id: 'fractal',
    name: 'Kaleidoscope',
    zh: '分形万花筒',
    renderer: 'webgl',
    params: [speed, intensity, count('folds', 'Symmetry', '对称数', 3, 12, 6)],
    load: () => import('../presets/fractal'),
  },
  {
    id: 'sphere',
    name: 'Pulse Sphere',
    zh: '脉动球体',
    renderer: 'webgl',
    params: [
      speed,
      intensity,
      count('detail', 'Displacement', '位移深度', 1, 12, 5),
    ],
    load: () => import('../presets/sphere'),
  },
  {
    id: 'type',
    name: 'Kinetic Type',
    zh: '文字律动',
    renderer: 'canvas2d',
    params: [speed, intensity],
    load: () => import('../presets/type'),
  },
]
for (const p of catalog)
  p.params = [
    ...p.params,
    {
      key: 'tint',
      kind: 'color',
      name: 'Accent color',
      zh: '强调色',
      min: -1,
      max: 16777215,
      step: 1,
      initial: -1,
    },
  ]
export const allEffects = [...catalog, ...elegantCatalog]
export const collection = (engine: string) =>
  engine === 'elegant' ? elegantCatalog : catalog
export const descriptor = (id: string) =>
  allEffects.find((p) => p.id === id) ?? catalog[0]
