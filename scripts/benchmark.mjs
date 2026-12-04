// Measures the production build using real animation frames, with speaker output disabled.
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { writeFile, mkdir } from 'node:fs/promises'
import os from 'node:os'
const server = await preview({
  logLevel: 'error',
  preview: { host: '127.0.0.1', port: 0 },
})
const port = server.httpServer.address().port
const elegant = process.argv.includes('--elegant')
const three = elegant || process.argv.includes('--three')
const mode = elegant ? 'elegant' : three ? 'three' : 'native'
const browser = await chromium.launch({
  channel: 'chromium',
  headless: true,
  args: [
    '--mute-audio',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []),
  ],
})
try {
  const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      locale: 'en-US',
    }),
    session = await page.context().newCDPSession(page)
  const warnings = []
  page.on('pageerror', (e) => warnings.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') warnings.push(m.text())
  })
  await page.addInitScript(() => {
    const counts = {},
      contexts = new Set(),
      get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (...args) {
      const ctx = get.apply(this, args)
      if (args[0] === 'webgl2' && ctx) contexts.add(ctx)
      return ctx
    }
    const proto = WebGL2RenderingContext.prototype
    let draws = 0,
      mostPoints = 0
    for (const method of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
    ]) {
      const original = proto[method]
      proto[method] = function (...args) {
        draws++
        if (method === 'drawArrays' && args[0] === this.POINTS)
          mostPoints = Math.max(mostPoints, args[2])
        return original.apply(this, args)
      }
    }
    window.draws = () => ({ draws, mostPoints })
    for (const type of [
      'Buffer',
      'Framebuffer',
      'Program',
      'Renderbuffer',
      'Shader',
      'Texture',
      'VertexArray',
      'Sampler',
      'Query',
      'TransformFeedback',
    ]) {
      counts[type] = 0
      const create = proto['create' + type],
        del = proto['delete' + type],
        set = new WeakSet()
      proto['create' + type] = function (...args) {
        const o = create.apply(this, args)
        if (o) {
          counts[type]++
          set.add(o)
        }
        return o
      }
      proto['delete' + type] = function (obj) {
        if (obj && set.delete(obj)) counts[type]--
        return del.call(this, obj)
      }
    }
    window.audit = () => {
      const gl = [...contexts][0],
        info = gl?.getExtension('WEBGL_debug_renderer_info')
      return {
        contexts: contexts.size,
        objects: { ...counts },
        renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '',
      }
    }
  })
  await page.goto('http://127.0.0.1:' + port + '/')
  if (three) {
    await page.getByLabel('Filter effects').selectOption(mode)
    await page.waitForFunction(
      () => document.querySelector('.stage canvas').dataset.engine === 'three',
    )
  }
  await page.getByRole('button', { name: 'Play demo', exact: true }).click()
  await page.locator('h1').click()
  await page.keyboard.press('h')
  await page.waitForTimeout(3500)
  const sampleFrames = async (duration) => {
    const c = document.querySelector('.stage canvas'),
      times = []
    let previous = await new Promise((r) => requestAnimationFrame(r))
    const initialDraws = window.draws().draws
    const start = previous
    while (previous - start < duration) {
      const now = await new Promise((r) => requestAnimationFrame(r))
      times.push(now - previous)
      previous = now
    }
    const sorted = [...times].sort((a, b) => a - b),
      r = c.getBoundingClientRect()
    return {
      frames: times.length,
      gpuDrawCalls: window.draws().draws - initialDraws,
      seconds: (previous - start) / 1000,
      meanFps: (times.length * 1000) / (previous - start),
      medianFrameMs: sorted[Math.floor(sorted.length / 2)],
      p95FrameMs: sorted[Math.floor(sorted.length * 0.95)],
      viewport: [r.width, r.height],
      renderBuffer: [c.width, c.height],
    }
  }
  const performanceData = await page.evaluate(sampleFrames, 10000)
  const firstScene = await page
    .locator('.stage canvas')
    .getAttribute('data-effect')
  const scenes = { [firstScene]: performanceData }
  const gallery = page.locator('.preset')
  for (let i = 1; i < (await gallery.count()); i++) {
    await page.mouse.move(5, 5)
    await page.mouse.move(22, 12)
    await gallery.nth(i).click()
    await page.locator('h1').click()
    await page.keyboard.press('h')
    await page.waitForTimeout(2400)
    const id = await page.locator('.stage canvas').getAttribute('data-effect')
    if (
      three &&
      (await page.locator('.stage canvas').getAttribute('data-engine')) !==
        'three'
    )
      throw Error('Unexpected fallback: ' + id)
    scenes[id] = await page.evaluate(sampleFrames, 2200)
  }
  await page.mouse.move(5, 5)
  await page.mouse.move(22, 12)
  await page.getByTitle('Pause', { exact: true }).click()
  const buttons = page.locator('.preset'),
    count = await buttons.count()
  async function cycle() {
    for (let i = 1; i <= count; i++) {
      await buttons.nth(i % count).click()
      await page.waitForFunction(() => {
        const c = document.querySelector('.stage canvas')
        return (
          c.dataset.effect ===
          document
            .querySelector('.preset[aria-pressed=true] img')
            .src.split('/')
            .pop()
            .split('.')[0]
        )
      })
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      )
    }
  }
  async function sample() {
    await page.waitForTimeout(850)
    await session.send('HeapProfiler.collectGarbage')
    return {
      ...(await page.evaluate(() => window.audit())),
      domNodes: (await session.send('Memory.getDOMCounters')).nodes,
      jsHeapBytes: (await session.send('Runtime.getHeapUsage')).usedSize,
    }
  }
  for (let n = 0; n < 20 / count; n++) await cycle()
  const baseline = await sample()
  for (let n = 0; n < 20 / count; n++) await cycle()
  const after20 = await sample()
  const measurement = {
    date: new Date().toISOString(),
    os: os.type() + ' ' + os.release(),
    cpu: os.cpus()[0].model,
    browser: browser.version(),
    effect: firstScene,
    largestPointDraw: await page.evaluate(() => window.draws().mostPoints),
    engine: mode,
    speakerOutput: 'muted',
    performance: performanceData,
    scenes,
    baseline,
    after20,
    heapDeltaBytes: after20.jsHeapBytes - baseline.jsHeapBytes,
    errors: warnings,
  }
  console.log(JSON.stringify(measurement, null, 2))
  await mkdir('docs', { recursive: true })
  await writeFile(
    elegant
      ? 'docs/benchmark-elegant.json'
      : three
        ? 'docs/benchmark-three.json'
        : 'docs/benchmark.json',
    JSON.stringify(measurement, null, 2) + '\n',
  )
  if (
    Object.keys(scenes).length !== (elegant ? 5 : 10) ||
    measurement.largestPointDraw !== (elegant ? 3000 : 100000) ||
    (three &&
      Object.values(scenes).some(
        (scene) => scene.gpuDrawCalls < scene.frames,
      )) ||
    after20.contexts !== 1 ||
    JSON.stringify(baseline.objects) !== JSON.stringify(after20.objects) ||
    warnings.length
  )
    throw Error('Graphics resource audit failed')
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
