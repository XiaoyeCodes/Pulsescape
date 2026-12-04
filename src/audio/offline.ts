import { audio } from './player'
import { player } from '../store/player'
import { type Grid, beatAt, tappedTempo } from './analysis/grid'
import type { AudioFeatures } from './analysis/features'
let grid: Grid | undefined,
  worker: Worker | undefined,
  revision = 0,
  index = -Infinity,
  previousLivePhase = 0,
  taps: number[] = []
export const sync = {
  manual: 0,
  offset: 0,
  gridReady: false,
  source: 'live' as 'live' | 'grid' | 'manual',
}
export function clearGrid() {
  revision++
  worker?.terminate()
  worker = undefined
  grid = undefined
  index = -Infinity
  previousLivePhase = 0
  taps = []
  sync.gridReady = false
  sync.manual = 0
  sync.source = 'live'
}
export async function prepareGrid(buffer: AudioBuffer, id: string) {
  clearGrid()
  const token = revision,
    rate = 12000
  try {
    const offline = new OfflineAudioContext(
        1,
        Math.ceil(buffer.duration * rate),
        rate,
      ),
      src = offline.createBufferSource()
    src.buffer = buffer
    src.connect(offline.destination)
    src.start()
    const mono = await offline.startRendering()
    if (token !== revision || id !== player().current) return
    const samples = mono.getChannelData(0).slice()
    worker = new Worker(new URL('./worklets/grid.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (e) => {
      if (token === revision) {
        grid = e.data
        sync.gridReady = !!grid?.bpm
        worker?.terminate()
        worker = undefined
      }
    }
    worker.onerror = () => {
      worker?.terminate()
      worker = undefined
    }
    worker.postMessage({ samples, rate }, [samples.buffer])
  } catch {
    /* Real-time analysis remains active while offline rendering is unavailable. */
  }
}
export function tap(time = performance.now() / 1000) {
  if (time - (taps.at(-1) ?? 0) > 1.6) taps = []
  taps = [...taps.slice(-7), time]
  const bpm = tappedTempo(taps)
  if (bpm) sync.manual = bpm
  manualOrigin = audio.position()
  return bpm
}
let manualOrigin = 0
export function scaleTempo(n: number, bpm: number) {
  const value = sync.manual || grid?.bpm || bpm
  if (value > 0) {
    sync.manual = Math.min(400, Math.max(30, value * n))
    manualOrigin = grid?.origin ?? audio.position()
  }
}
export function correct(f: AudioFeatures) {
  const bpm = sync.manual || grid?.bpm,
    confidence = sync.manual ? 1 : grid?.confidence
  if (!bpm || confidence === undefined) {
    sync.source = 'live'
    if (f.bpm && sync.offset) {
      const shifted = beatAt((f.beatPhase * 60) / f.bpm, f.bpm, 0, sync.offset)
      f.beatPhase = shifted.beatPhase
      f.barPhase =
        (((f.barPhase - ((sync.offset / 1000) * f.bpm) / 240) % 1) + 1) % 1
      f.beat = f.beatPhase < previousLivePhase - 0.4 && f.bpmConfidence > 0.18
      previousLivePhase = f.beatPhase
    }
    return f
  }
  sync.source = sync.manual ? 'manual' : 'grid'
  const v = beatAt(
    f.time,
    bpm,
    sync.manual ? manualOrigin : grid!.origin,
    sync.offset,
  )
  f.bpm = bpm
  f.bpmConfidence = confidence
  f.beat = v.index !== index && confidence > 0.18
  index = v.index
  f.beatPhase = v.beatPhase
  f.barPhase = v.barPhase
  return f
}
