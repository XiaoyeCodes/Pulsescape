import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--mute-audio', '--enable-gpu', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage(),
    errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/__view_review__', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><body></body>',
    }),
  )
  await page.goto(
    (process.env.STUDIO_DEV_URL ?? 'http://127.0.0.1:5173') +
      '/__view_review__',
  )
  const { image, records } = await page.evaluate(async () => {
    const { definitions } = await import('/src/visuals/elegant/spec.ts'),
      { createElegantEffect } = await import('/src/visuals/elegant/module.ts'),
      { silentFrame } = await import('/src/visuals/elegant/audio.ts')
    const mount = document.createElement('div'),
      canvas = document.createElement('canvas'),
      sheet = document.createElement('canvas'),
      sample = document.createElement('canvas')
    mount.style.cssText = 'width:480px;height:270px'
    document.body.append(mount)
    mount.append(canvas)
    sample.width = 160
    sample.height = 90
    const pixels = sample.getContext('2d', { willReadFrequently: true })
    sheet.width = 1230
    sheet.height = 960
    const pen = sheet.getContext('2d')
    pen.fillStyle = '#151518'
    pen.fillRect(0, 0, sheet.width, sheet.height)
    const cols = [
      '默认视角',
      '背面 · 最近 / 最低俯仰角',
      '侧后方 · 最远 / 最高俯仰角',
      '关闭辉光',
    ]
    pen.fillStyle = '#d6ccbf'
    pen.font = '16px "Microsoft YaHei", sans-serif'
    cols.forEach((s, i) => pen.fillText(s, 12 + 306 * i, 25))
    const shared = new Map(),
      records = [],
      quiet = silentFrame()
    let camera
    for (const [row, d] of definitions.entries()) {
      const effect = createElegantEffect(d.id, {
        canvas,
        shared,
        externalSizing: true,
      })
      effect.setInteractive(false)
      effect.init(mount, { palette: ['#ff7a3d', '#98a9b2'], params: {} })
      effect.resize(480, 270)
      const renderer = shared.get('three'),
        original = renderer.render
      renderer.render = function (scene, cam) {
        if (cam.isPerspectiveCamera) camera = cam
        return original.call(this, scene, cam)
      }
      try {
        for (let i = 0; i < 12; i++) effect.update(0.06, i * 0.06, quiet)
        const result = { effect: d.id, views: [] }
        for (let column = 0; column < 4; column++) {
          const { distance, azimuth, polar, min, max, low, high } = d.shot
          const angle =
            ([azimuth, azimuth + 180, azimuth + 115, azimuth][column] *
              Math.PI) /
            180
          const pitch =
            ([polar, low - 7, high + 7, polar][column] * Math.PI) / 180
          const radius = [distance, min * 0.8, max * 1.2, distance][column]
          camera.position.setFromSphericalCoords(radius, pitch, angle)
          effect.setParams({ bloom: Number(column !== 3) })
          effect.update(0.016, 0.75, quiet)
          pixels.drawImage(canvas, 0, 0, 160, 90)
          const data = pixels.getImageData(0, 0, 160, 90).data
          let black = 0,
            peak = 0
          for (let j = 0; j < data.length; j += 4) {
            const k = Math.max(data[j], data[j + 1], data[j + 2])
            if (k < 48) black++
            peak = Math.max(peak, k)
          }
          result.views.push({
            distance: +camera.position.length().toFixed(3),
            polarDegrees: +(
              (Math.acos(camera.position.y / camera.position.length()) * 180) /
              Math.PI
            ).toFixed(2),
            darkFraction: +(black / (160 * 90)).toFixed(3),
            peak,
          })
          pen.drawImage(canvas, 12 + column * 306, 36 + row * 184, 295, 166)
          pen.fillStyle = '#e5d9cc'
          pen.font = '14px "Microsoft YaHei",sans-serif'
          pen.fillText(d.zh, 19 + column * 306, 195 + row * 184)
        }
        records.push(result)
      } finally {
        renderer.render = original
        effect.dispose()
      }
    }
    for (const obj of [...shared.values()].reverse()) obj.dispose()
    return { image: sheet.toDataURL('image/webp', 0.93).split(',')[1], records }
  })
  if (errors.length) throw Error(errors.join('\n'))
  for (const row of records)
    if (row.views[0].darkFraction < 0.4 || row.views.some((v) => v.peak < 35))
      throw Error('Inspect ' + row.effect + ' ' + JSON.stringify(row.views))
  await writeFile('docs/elegant-views.webp', Buffer.from(image, 'base64'))
  await writeFile(
    'docs/elegant-views.json',
    JSON.stringify(records, null, 2) + '\n',
  )
} finally {
  await browser.close()
}
