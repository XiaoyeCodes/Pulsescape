// Run with the dev server available. All images are frames of the actual modules.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--mute-audio', '--enable-gpu', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage(),
    errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/__art__', (route) =>
    route.fulfill({
      body: '<!doctype html><body></body>',
      contentType: 'text/html',
    }),
  )
  await page.goto(
    (process.env.STUDIO_DEV_URL ?? 'http://127.0.0.1:5173') + '/__art__',
  )
  const result = await page.evaluate(async () => {
    const { definitions } = await import('/src/visuals/elegant/spec.ts'),
      { createElegantEffect } = await import('/src/visuals/elegant/module.ts'),
      { silentFrame } = await import('/src/visuals/elegant/audio.ts')
    const canvas = document.createElement('canvas'),
      dest = document.createElement('canvas'),
      mount = document.createElement('div'),
      sheet = document.createElement('canvas')
    mount.style.cssText = 'width:640px;height:360px'
    document.body.append(mount)
    mount.append(canvas)
    dest.width = 640
    dest.height = 360
    sheet.width = 1440
    sheet.height = 602
    const pen = sheet.getContext('2d')
    pen.fillStyle = '#141517'
    pen.fillRect(0, 0, 1440, 560)
    const tiles = [],
      shared = new Map(),
      f = silentFrame()
    for (const [i, d] of definitions.entries()) {
      const scene = createElegantEffect(d.id, {
        canvas,
        externalSizing: true,
        shared,
      })
      scene.setInteractive(false)
      scene.init(mount, { palette: ['#FF7A3D', '#98a9b2'], params: {} })
      scene.resize(640, 360)
      try {
        for (let n = 0; n < 36; n++) {
          f.bass = 0.38
          f.mid = 0.25
          f.high = 0.22
          f.energy = 0.3
          f.beat = n === 3
          f.beatStrength = 0.7
          scene.update(1 / 30, n / 30, f)
        }
        dest.getContext('2d').drawImage(canvas, 0, 0)
        const col = i % 3,
          row = Math.floor(i / 3),
          x = 12 + col * 476 + row * 238,
          y = 12 + row * 296
        pen.drawImage(dest, x, y, 460, 259)
        pen.font = '16px "Microsoft YaHei",sans-serif'
        pen.fillStyle = '#e5e0d6'
        pen.fillText(d.zh + '  /  ' + d.name, x + 3, y + 282)
        tiles.push([d.id, dest.toDataURL('image/webp', 0.92).split(',')[1]])
      } finally {
        scene.dispose()
      }
    }
    for (const resource of [...shared.values()].reverse()) resource.dispose()
    return { tiles, sheet: sheet.toDataURL('image/webp', 0.94).split(',')[1] }
  })
  if (errors.length) throw Error(errors.join('\n'))
  await mkdir('public/art/elegant', { recursive: true })
  for (const [id, b] of result.tiles)
    await writeFile(
      'public/art/elegant/' + id + '.webp',
      Buffer.from(b, 'base64'),
    )
  await writeFile(
    'docs/elegant-gallery.webp',
    Buffer.from(result.sheet, 'base64'),
  )
} finally {
  await browser.close()
}
