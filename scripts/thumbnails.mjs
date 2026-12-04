// Start the Vite development server before running this maintenance script.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await page.goto(process.env.STUDIO_DEV_URL || 'http://127.0.0.1:5173/')
  const art = await page.evaluate(async () => {
    const { catalog } = await import('/src/visuals/core/catalog.ts'),
      { silence } = await import('/src/audio/analysis/features.ts'),
      { defaults } = await import('/src/visuals/core/types.ts'),
      { palettes } = await import('/src/visuals/palettes/index.ts')
    const indices = [0, 2, 1, 5, 3, 4, 7, 2, 1, 0],
      result = []
    for (const [index, entry] of catalog.entries()) {
      const canvas = document.createElement('canvas'),
        image = document.createElement('canvas')
      image.width = 360
      image.height = 160
      const preset = (await entry.load()).default(),
        values = defaults(entry.params)
      preset.init({
        canvas,
        values: () => values,
        colors: () => palettes[indices[index]].colors,
        text: () => ['PULSE', 'PULS E S C A P E'],
        reduced: () => false,
      })
      preset.resize(360, 160)
      const f = silence()
      for (let frame = 0; frame < (entry.id === 'fluid' ? 190 : 4); frame++) {
        preset.update(f, 0.07)
        preset.render()
      }
      image.getContext('2d').drawImage(canvas, 0, 0)
      result.push([entry.id, image.toDataURL('image/webp', 0.89).split(',')[1]])
      preset.dispose()
      if (entry.renderer === 'webgl')
        canvas
          .getContext('webgl2')
          ?.getExtension('WEBGL_lose_context')
          ?.loseContext()
    }
    return result
  })
  await mkdir('public/art', { recursive: true })
  for (const [id, data] of art)
    await writeFile('public/art/' + id + '.webp', Buffer.from(data, 'base64'))
} finally {
  await browser.close()
}
