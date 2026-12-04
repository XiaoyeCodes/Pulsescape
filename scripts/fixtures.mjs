// Regenerate the short, originally synthesized codec and metadata fixtures.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/fixtures', { recursive: true })
for (const ext of ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'webm'])
  execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=220:sample_rate=24000:duration=3',
    '-metadata',
    'title=Fixture Pulse',
    '-metadata',
    'artist=Pulsescape Test',
    '-ac',
    '1',
    'tests/fixtures/pulse.' + ext,
  ])
