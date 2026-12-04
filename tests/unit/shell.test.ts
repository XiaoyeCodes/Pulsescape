import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
it('mounts the studio from a static entry point', () => {
  expect(readFileSync('index.html', 'utf8')).toContain('/src/main.tsx')
})
