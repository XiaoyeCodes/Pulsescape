import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
const b = await chromium.launch({ args: ['--mute-audio'] })
try {
  const p = await b.newPage()
  await p.goto(process.env.STUDIO_DEV_URL || 'http://127.0.0.1:5173/')
  const { icons, peaks } = await p.evaluate(async () => {
    const logo = new Image()
    logo.src = '/pulse.svg'
    await logo.decode()
    const icons = []
    for (const n of [192, 512]) {
      const c = document.createElement('canvas')
      c.width = c.height = n
      const g = c.getContext('2d')
      g.fillStyle = '#ff733a'
      g.fillRect(0, 0, n, n)
      g.drawImage(logo, n * 0.1, n * 0.1, n * 0.8, n * 0.8)
      icons.push(c.toDataURL().split(',')[1])
    }
    const { synthesize, waveformPeaks } = await import(
      '/src/audio/sources/synth.ts'
    )
    return {
      icons,
      peaks: [0, 1, 2].map((i) =>
        waveformPeaks(synthesize(i)).map((x) => +x.toFixed(3)),
      ),
    }
  })
  for (const [i, n] of [192, 512].entries())
    await writeFile(
      'public/icons/pulse-' + n + '.png',
      Buffer.from(icons[i], 'base64'),
    )
  await writeFile(
    'src/audio/sources/demo-peaks.json',
    JSON.stringify(peaks) + '\n',
  )
} finally {
  await b.close()
}
