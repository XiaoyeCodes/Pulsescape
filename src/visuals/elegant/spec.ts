import type { Descriptor, Param } from '../core/types'
export type ElegantId = 'liquid' | 'silk' | 'water' | 'astrolabe' | 'dust'
export interface Shot {
  distance: number
  polar: number
  azimuth: number
  min: number
  max: number
  low: number
  high: number
  fov: number
}
type Definition = {
  id: ElegantId
  name: string
  zh: string
  shot: Shot
  params: Param[]
}
const knob = (
  key: string,
  zh: string,
  name: string,
  min: number,
  max: number,
  initial: number,
  step = 0.01,
): Param => ({ key, zh, name, min, max, initial, step })
const orbit = knob('orbit', '自动旋转速度', 'Orbit speed', 0, 0.8, 0.3)
export const definitions: Definition[] = [
  {
    id: 'liquid',
    name: 'Liquid Drop',
    zh: '液态水滴',
    shot: {
      distance: 5.45,
      polar: 80,
      azimuth: 12,
      min: 2.2,
      max: 6,
      low: 20,
      high: 100,
      fov: 32,
    },
    params: [
      knob('amplitude', '形变幅度', 'Displacement', 0, 1, 0.8),
      knob('flow', '流动速度', 'Flow speed', 0.4, 1.6, 1),
      knob('transmission', '透明度', 'Transmission', 0.5, 1, 0.95),
      knob('ior', '折射率', 'Index of refraction', 1.05, 1.8, 1.45),
      knob('dispersion', '色散感', 'Thin-film lustre', 0, 0.3, 0.15),
      orbit,
    ],
  },
  {
    id: 'silk',
    name: 'Silk Ribbons',
    zh: '丝绸飘带',
    shot: {
      distance: 6.5,
      polar: 84,
      azimuth: 20,
      min: 3,
      max: 9,
      low: 35,
      high: 145,
      fov: 37,
    },
    params: [
      knob('count', '丝带数量', 'Ribbons', 1, 3, 3, 1),
      knob('amplitude', '波动幅度', 'Wave amplitude', 0, 1, 0.7),
      knob('wind', '风速', 'Wind speed', 0.45, 1.55, 1),
      knob('sheen', '光泽强度', 'Silk sheen', 0, 1, 0.91),
      knob('depth', '景深强度', 'Depth of field', 0, 1, 0.34),
    ],
  },
  {
    id: 'water',
    name: 'Still Water',
    zh: '静水涟漪',
    shot: {
      distance: 9.5,
      polar: 78,
      azimuth: 0,
      min: 4,
      max: 25,
      low: 50,
      high: 86,
      fov: 38,
    },
    params: [
      knob('amplitude', '涟漪强度', 'Ripple strength', 0, 1, 0.7),
      knob('spread', '涟漪扩散速度', 'Ripple speed', 0.55, 1.6, 1),
      knob('calm', '水面平静度', 'Stillness', 0, 1, 0.7),
      knob('reflection', '倒影亮度', 'Reflection', 0.2, 1.5, 0.94),
      knob('fog', '雾浓度', 'Mist density', 0.012, 0.065, 0.03, 0.001),
    ],
  },
  {
    id: 'astrolabe',
    name: 'Astrolabe',
    zh: '浑天仪',
    shot: {
      distance: 4.8,
      polar: 65,
      azimuth: 22,
      min: 2,
      max: 7,
      low: 5,
      high: 175,
      fov: 40,
    },
    params: [
      knob('count', '环数量', 'Rings', 3, 5, 5, 1),
      knob('speed', '旋转速度', 'Rotation speed', 0.5, 1.5, 1),
      knob('tube', '环粗细', 'Ring thickness', 0.008, 0.015, 0.012, 0.001),
      knob('polish', '金属光泽', 'Metal polish', 0, 1, 0.75),
      knob('points', '光点数量', 'Orbiting lights', 0, 5, 3, 1),
      orbit,
    ],
  },
  {
    id: 'dust',
    name: 'Dust in Light',
    zh: '光尘',
    shot: {
      distance: 6.3,
      polar: 83,
      azimuth: 12,
      min: 3,
      max: 10,
      low: 30,
      high: 150,
      fov: 39,
    },
    params: [
      knob('light', '光束强度', 'Beam intensity', 0.3, 1.5, 1),
      knob('angle', '光束角度', 'Beam tilt', 15, 55, 36, 1),
      knob('count', '尘埃密度', 'Dust motes', 2000, 4000, 3000, 100),
      knob('drift', '漂移速度', 'Drift speed', 0.4, 1.5, 0.8),
      knob('depth', '景深强度', 'Depth of field', 0, 1, 0.6),
    ],
  },
]
export const elegantCatalog: Descriptor[] = definitions.map((d) => ({
  ...d,
  renderer: 'webgl',
  load: async () => {
    const { createStudioElegant } = await import('./adapter')
    return { default: () => createStudioElegant(d.id) }
  },
}))
export function elegantDefinition(id: string) {
  return definitions.find((d) => d.id === id)
}
