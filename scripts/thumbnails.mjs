// Start the Vite development server before running this maintenance script.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await page.goto(process.env.STUDIO_DEV_URL || 'http://127.0.0.1:5173/')
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const three = process.argv.includes('--three')
  const art = await page.evaluate(async (three) => {
    const { catalog } = await import('/src/visuals/core/catalog.ts'),
      { silence } = await import('/src/audio/analysis/features.ts'),
      { defaults } = await import('/src/visuals/core/types.ts'),
      { palettes } = await import('/src/visuals/palettes/index.ts')
    const sheet = document.createElement('canvas')
    sheet.width = 1520
    sheet.height = 348
    const sheetPen = sheet.getContext('2d')
    sheetPen.fillStyle = '#151319'
    sheetPen.fillRect(0, 0, sheet.width, sheet.height)
    const indices = [0, 2, 1, 5, 3, 4, 7, 2, 1, 0],
      result = []
    const threeFactory =
      three &&
      (await import('/src/visuals/presets/three/index.ts')).createThreePreset
    for (const [index, entry] of catalog.entries()) {
      const canvas = document.createElement('canvas'),
        image = document.createElement('canvas')
      image.width = 360
      image.height = 160
      const preset = threeFactory
          ? threeFactory(entry.id)
          : (await entry.load()).default(),
        values = defaults(entry.params)
      preset.init({
        canvas,
        values: () => values,
        colors: () => palettes[indices[index]].colors,
        text: () => ['NEON DRIFT', 'Pulsescape'],
        reduced: () => false,
      })
      preset.resize(360, 160)
      const f = silence()
      const warmup = { fluid: three ? 50 : 190, terrain: three ? 64 : 12 }
      for (let frame = 0; frame < (warmup[entry.id] ?? 12); frame++) {
        const phase = frame * 0.18
        f.rms = 0.32 + 0.12 * Math.sin(phase)
        f.bands.bass = 0.6
        f.bands.mid = 0.32
        f.bands.treble = 0.16
        f.beat = frame % 7 === 0
        f.kick = f.beat
        f.bpm = 128
        f.bpmConfidence = 0.92
        f.barPhase = (frame % 28) / 28
        for (let i = 0; i < f.spectrum.length; i++)
          f.spectrum[i] =
            (0.22 +
              0.65 *
                Math.abs(
                  Math.sin(i * 0.14 + phase) *
                    Math.cos(i * 0.058 - phase * 0.18),
                )) *
            Math.exp(-i / 90)
        for (let i = 0; i < f.waveform.length; i++)
          f.waveform[i] =
            0.26 * Math.sin(i * 0.1 + phase) + 0.12 * Math.sin(i * 0.053)
        preset.update(f, 0.07)
        preset.render()
      }
      image.getContext('2d').drawImage(canvas, 0, 0)
      if (three) {
        const x = 12 + (index % 5) * 300,
          y = 12 + Math.floor(index / 5) * 170
        sheetPen.drawImage(image, x, y, 292, 130)
        sheetPen.fillStyle = '#ece9e4'
        sheetPen.font = '18px "Microsoft YaHei", sans-serif'
        sheetPen.fillText(entry.zh, x + 2, y + 154)
      }
      result.push([entry.id, image.toDataURL('image/webp', 0.89).split(',')[1]])
      preset.dispose()
      if (preset.renderer === 'webgl')
        canvas
          .getContext('webgl2')
          ?.getExtension('WEBGL_lose_context')
          ?.loseContext()
    }
    return {
      tiles: result,
      sheet: three ? sheet.toDataURL('image/webp', 0.94).split(',')[1] : null,
    }
  }, three)
  if (errors.length) throw Error(errors.join('\n'))
  const destination = three ? 'public/art/three' : 'public/art'
  await mkdir(destination, { recursive: true })
  for (const [id, data] of art.tiles)
    await writeFile(
      destination + '/' + id + '.webp',
      Buffer.from(data, 'base64'),
    )
  if (art.sheet)
    await writeFile('docs/three-gallery.webp', Buffer.from(art.sheet, 'base64'))
} finally {
  await browser.close()
}
