export const bandEdges = [20, 60, 250, 500, 2000, 6000, 20000]
export const bandNames = [
  'sub',
  'bass',
  'lowMid',
  'mid',
  'highMid',
  'treble',
] as const
export type Bands = Record<(typeof bandNames)[number], number>
export interface AudioFeatures {
  time: number
  spectrum: Float32Array
  waveform: Float32Array
  rms: number
  bands: Bands
  spectralCentroid: number
  spectralFlux: number
  onset: boolean
  beat: boolean
  beatPhase: number
  barPhase: number
  bpm: number
  bpmConfidence: number
  kick: boolean
  snare: boolean
  hihat: boolean
}
export const bands = (v = 0): Bands => ({
  sub: v,
  bass: v,
  lowMid: v,
  mid: v,
  highMid: v,
  treble: v,
})
export function silence(): AudioFeatures {
  return {
    time: 0,
    spectrum: new Float32Array(64),
    waveform: new Float32Array(256),
    rms: 0,
    bands: bands(),
    spectralCentroid: 0,
    spectralFlux: 0,
    onset: false,
    beat: false,
    beatPhase: 0,
    barPhase: 0,
    bpm: 0,
    bpmConfidence: 0,
    kick: false,
    snare: false,
    hihat: false,
  }
}
export const clamp = (v: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, v))
export const mod = (x: number, n: number) => ((x % n) + n) % n
