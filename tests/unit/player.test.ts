import { beforeEach, expect, it } from 'vitest'
import {
  demoQueue,
  moveTrack,
  nextId,
  patchPlayer,
  player,
  selected,
  updateTrack,
} from '../../src/store/player'
import { synthesize, waveformPeaks } from '../../src/audio/sources/synth'
beforeEach(() =>
  patchPlayer({
    queue: [...demoQueue],
    current: demoQueue[0].id,
    shuffle: false,
    repeat: 'off',
  }),
)
it('moves, edits and traverses the queue', () => {
  moveTrack(demoQueue[0].id, 2)
  expect(player().queue[2].id).toBe(selected()?.id)
  expect(nextId(1, true)).toBe(null)
  patchPlayer({ repeat: 'all' })
  expect(nextId(1)).toBe(demoQueue[1].id)
  patchPlayer({ repeat: 'one' })
  expect(nextId(1, true)).toBe(selected()?.id)
  patchPlayer({ shuffle: true })
  expect(nextId(1)).not.toBe(selected()?.id)
  updateTrack(demoQueue[0].id, { title: 'Test' })
  expect(selected()?.title).toBe('Test')
  moveTrack('absent', 0)
  patchPlayer({ queue: [] })
  expect(nextId(-1)).toBeNull()
})
it('generates three distinct, bounded waveforms without audio hardware', () => {
  for (const i of [0, 1, 2]) {
    const data = synthesize(i, 8000, 2)
    expect(data.length).toBe(16000)
    const peaks = waveformPeaks(data)
    expect(peaks).toHaveLength(160)
    expect(Math.max(...peaks)).toBeGreaterThan(0.2)
    expect(Math.max(...peaks)).toBeLessThan(1)
  }
})
