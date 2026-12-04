import { it, expect } from 'vitest'
import { MotionLimiter } from '../../src/visuals/core/motion'
import { silence } from '../../src/audio/analysis/features'
it('limits transient flashes to two per second and damps energy', () => {
  const motion = new MotionLimiter(),
    f = silence()
  f.rms = 1
  f.beat = f.kick = true
  let pulses = 0
  for (let i = 0; i < 60; i++) {
    const out = motion.filter(f, 1 / 60, i / 60)
    if (!i) expect(out.rms).toBeLessThan(0.1)
    if (out.beat) pulses++
  }
  expect(pulses).toBe(2)
})
