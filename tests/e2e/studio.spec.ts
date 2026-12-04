import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const stage = 'canvas[aria-label="Audio visualization"]'
async function wake(p: Page) {
  await p.mouse.move(13, 13)
  await p.mouse.move(20, 14)
}
async function start(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Play demo', exact: true }).click()
  await expect(page.getByTitle('Pause', { exact: true })).toBeVisible()
  await expect(page.getByTitle('Unmute', { exact: true })).toBeVisible()
}
async function pixels(page: Page) {
  return page.locator(stage).evaluate((c: HTMLCanvasElement) => {
    const a = document.createElement('canvas')
    a.width = 44
    a.height = 28
    const g = a.getContext('2d')!
    g.drawImage(c, 0, 0, 44, 28)
    return Array.from(g.getImageData(0, 0, 44, 28).data).join(',')
  })
}
test.use({ locale: 'en-US' })
test('silent demo, worklet tempo lock, ten effects and twenty switches', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await start(page)
  const before = await pixels(page)
  await expect.poll(() => pixels(page)).not.toBe(before)
  await wake(page)
  await page.getByRole('button', { name: 'Diagnostics' }).click()
  await expect(page.locator('.debug')).toContainText('AudioWorklet')
  await expect(page.locator('.debug')).toContainText(/12[6789]\.\d BPM/, {
    timeout: 15000,
  })
  await page.locator('.debug').getByTitle('Close').click()
  const presets = page.locator('.preset')
  await expect(presets).toHaveCount(10)
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < 10; i++) {
      await presets.nth(i).click()
      await expect(presets.nth(i)).toHaveAttribute('aria-pressed', 'true')
      await page.waitForTimeout(100)
    }
  expect(errors).toEqual([])
})
for (const ext of ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'webm'])
  test('imports and decodes ' + ext, async ({ page }) => {
    await page.goto('/')
    await page
      .locator('input[type=file][accept^="audio"]')
      .setInputFiles('tests/fixtures/pulse.' + ext)
    await expect(page.getByTitle('Pause', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('slider', { name: 'Seek', exact: true }),
    ).toHaveAttribute('max', /^3(\.\d+)?$/)
    if (['mp3', 'ogg', 'flac', 'm4a', 'webm'].includes(ext))
      await expect(page.locator('.trackname strong')).toHaveText(
        'Fixture Pulse',
      )
    await expect(page.locator('.trackname')).not.toBeEmpty()
  })
test('drop, queue, unsupported file and keyboard transport', async ({
  page,
}) => {
  await page.goto('/')
  const bytes = Array.from(await readFile('tests/fixtures/pulse.mp3'))
  await page.evaluate((data) => {
    const dt = new DataTransfer()
    dt.items.add(
      new File([new Uint8Array(data)], 'dragged.mp3', { type: 'audio/mpeg' }),
    )
    document
      .querySelector('main')!
      .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt }))
  }, bytes)
  await expect(page.locator('.trackname')).toContainText('Fixture Pulse')
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await expect(page.locator('.queue-row')).toHaveCount(4)
  await expect(page.locator('.queue-row').last()).toContainText(
    'Pulsescape Test',
  )
  await page.locator('input[type=file][accept^="audio"]').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not audio'),
  })
  await expect(page.getByRole('status')).toContainText('Unsupported')
  await page.getByRole('button', { name: 'Studio', exact: true }).click()
  await page.getByRole('button', { name: 'Play demo' }).click()
  await page.locator('h1').click()
  await page.keyboard.press('ArrowRight')
  await expect
    .poll(() =>
      page
        .getByRole('slider', { name: 'Seek', exact: true })
        .inputValue()
        .then(Number),
    )
    .toBeGreaterThan(4)
  await page.keyboard.press('Space')
  await expect(page.getByTitle('Play', { exact: true })).toBeVisible()
  await page.keyboard.press('3')
  await expect(page.locator('.stage-bottom')).toContainText('Orbital Ring')
  await page.keyboard.press('h')
  await expect(page.locator('.app')).toHaveClass(/immersive/)
  await page.keyboard.press('h')
  await expect(page.locator('.app')).not.toHaveClass(/immersive/)
})
test('downloads a valid PNG and a WebM with actual audio and selected height', async ({
  page,
}) => {
  await start(page)
  await page.getByLabel('Filter effects').selectOption('three')
  await expect(page.locator(stage)).toHaveAttribute('data-engine', 'three')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const pngPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Snapshot (PNG)' }).click()
  const png = await pngPromise
  expect((await readFile((await png.path())!)).subarray(1, 4).toString()).toBe(
    'PNG',
  )
  await wake(page)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('button', { name: 'Record video', exact: true }).click()
  await page.getByLabel('Duration (seconds)').fill('2')
  await page.getByLabel('Resolution').selectOption('480')
  const result = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Start recording' }).click()
  const video = await result,
    bytes = await readFile((await video.path())!)
  expect(bytes.subarray(0, 4).toString('hex')).toBe('1a45dfa3')
  const info = await page.evaluate(async (data) => {
    const buffer = new Uint8Array(data),
      url = URL.createObjectURL(new Blob([buffer], { type: 'video/webm' })),
      vid = document.createElement('video')
    vid.muted = true
    vid.preload = 'metadata'
    const dimensions = new Promise<number>((ok, fail) => {
      vid.onloadedmetadata = () => ok(vid.videoHeight)
      vid.onerror = fail
    })
    vid.src = url
    const off = new OfflineAudioContext(1, 48000, 48000),
      audio = await off.decodeAudioData(buffer.buffer)
    let power = 0
    for (const x of audio.getChannelData(0)) power += x * x
    const h = await dimensions
    URL.revokeObjectURL(url)
    return { h, rms: Math.sqrt(power / audio.length) }
  }, Array.from(bytes))
  expect(info.h).toBe(480)
  expect(info.rms).toBeGreaterThan(0.005)
})
test('mic permission handling, synthetic live input, URL failure', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await page.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: () =>
        Promise.reject(new DOMException('User denied', 'NotAllowedError')),
    })
  })
  await page.getByRole('button', { name: 'Microphone', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('permission')
  await context.grantPermissions(['microphone'], {
    origin: 'http://127.0.0.1:4173',
  })
  await page.reload()
  await page.getByRole('button', { name: 'Microphone', exact: true }).click()
  await expect(page.locator('.trackname')).toContainText('Live input')
  await page.getByTitle('Pause', { exact: true }).click()
  await page.getByRole('button', { name: 'More inputs' }).click()
  await page.getByRole('button', { name: 'Audio URL', exact: true }).click()
  await page
    .getByLabel('Audio URL', { exact: true })
    .fill('http://127.0.0.1:4173/invalid-audio')
  await page.getByTitle('Load URL').click()
  await expect(page.getByRole('status')).toContainText('CORS')
})
test('presets, hash share and offline PWA restart', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.getByLabel('Filter effects').selectOption('three')
  await page.getByRole('button', { name: 'Orbital Ring' }).click()
  await page.getByTitle('Aurora', { exact: true }).click()
  await page.getByRole('button', { name: 'Controls', exact: true }).click()
  await page.getByRole('button', { name: 'Save preset', exact: true }).click()
  await page.getByLabel('Preset name').fill('Green Orbit')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('button', { name: 'Copy share link' }).click()
  const url = await page.evaluate(() => navigator.clipboard.readText())
  expect(url).toContain('#scene=')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((r) =>
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => r(),
          { once: true },
        ),
      )
  })
  await context.setOffline(true)
  await page.goto(url)
  await page.reload()
  await expect(page.locator('.stage-bottom')).toContainText('Orbital Ring')
  await expect(page.locator(stage)).toHaveAttribute('data-engine', 'three')
  await expect(page.getByLabel('Filter effects')).toHaveValue('three')
  await expect(page.getByTitle('Aurora', { exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Controls', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Green Orbit' })).toBeVisible()
  await page.getByRole('button', { name: 'Play demo', exact: true }).click()
  await expect(page.getByTitle('Pause', { exact: true })).toBeVisible()
})
test('mobile layout, swipe, focus and preferred reduced motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.locator('.stage').evaluate((el) => {
    const touch = (x: number) =>
      new Touch({ identifier: 1, target: el, clientX: x, clientY: 160 })
    el.dispatchEvent(
      new TouchEvent('touchstart', { bubbles: true, touches: [touch(230)] }),
    )
    el.dispatchEvent(
      new TouchEvent('touchend', {
        bubbles: true,
        changedTouches: [touch(40)],
      }),
    )
  })
  await expect(page.locator('.stage-bottom')).toContainText('Spectrum Bars')
  await page.getByRole('button', { name: 'Controls', exact: true }).click()
  await expect(
    page.getByLabel('Reduce flashing', { exact: true }),
  ).toBeChecked()
  await page.getByTitle('Keyboard shortcuts').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
