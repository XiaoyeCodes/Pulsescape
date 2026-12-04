import { create } from 'zustand'
import peaks from '../audio/sources/demo-peaks.json'
import { demos } from '../audio/sources/synth'
export interface Track {
  id: string
  title: string
  artist: string
  style: string
  duration: number
  kind: 'demo' | 'file' | 'url'
  demo?: number
  file?: File
  url?: string
  cover?: string
  peaks?: number[]
}
export type PlayerState = {
  queue: Track[]
  current: string | null
  playing: boolean
  loading: boolean
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: 'off' | 'one' | 'all'
  live: '' | 'mic' | 'system'
  message: string
}
export const demoQueue: Track[] = demos.map((d, i) => ({
  ...d,
  duration: (60 / d.bpm) * 4 * d.bars,
  kind: 'demo',
  demo: i,
  peaks: peaks[i],
}))
export const usePlayer = create<PlayerState>(() => ({
  queue: [...demoQueue],
  current: demoQueue[0].id,
  playing: false,
  loading: false,
  volume: 0.65,
  muted: true,
  shuffle: false,
  repeat: 'off',
  live: '',
  message: '',
}))
export const player = usePlayer.getState
export const patchPlayer = usePlayer.setState
export function selected() {
  return player().queue.find((t) => t.id === player().current)
}
export function notify(message: string) {
  patchPlayer({ message })
}
export function updateTrack(id: string, props: Partial<Track>) {
  patchPlayer((s) => ({
    queue: s.queue.map((t) => (t.id === id ? { ...t, ...props } : t)),
  }))
}
export function moveTrack(id: string, to: number) {
  const q = [...player().queue],
    from = q.findIndex((t) => t.id === id)
  if (from < 0 || to < 0 || to >= q.length) return
  q.splice(to, 0, q.splice(from, 1)[0])
  patchPlayer({ queue: q })
}
export function nextId(step: number, automatic = false) {
  const { queue, current, shuffle, repeat } = player()
  const i = queue.findIndex((t) => t.id === current)
  if (!queue.length) return null
  if (automatic && repeat === 'one') return current
  if (shuffle && queue.length > 1)
    return queue[
      (i + 1 + Math.floor(Math.random() * (queue.length - 1))) % queue.length
    ].id
  if (automatic && i === queue.length - 1 && repeat === 'off') return null
  return queue[(i + step + queue.length) % queue.length].id
}
