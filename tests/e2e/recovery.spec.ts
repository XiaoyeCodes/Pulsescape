import { test, expect } from '@playwright/test'
declare global {
  interface Window {
    testGL: WebGL2RenderingContext
    testLoss: WEBGL_lose_context
  }
}
test.use({ locale: 'en-US' })
for (const engine of ['native', 'three', 'elegant'])
  test(
    'survives and restores a lost WebGL context in ' + engine,
    async ({ page }) => {
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext
        Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
          value: function (this: HTMLCanvasElement, ...args: unknown[]) {
            const result = Reflect.apply(original, this, args)
            if (args[0] === 'webgl2' && result) window.testGL = result
            return result
          },
        })
      })
      await page.goto('/')
      const canvas = page.locator('.stage canvas')
      if (engine === 'three') {
        await page.getByLabel('Filter effects').selectOption('three')
        await page.getByRole('button', { name: 'Orbital Ring' }).click()
        await expect(canvas).toHaveAttribute('data-engine', 'three')
        await expect(canvas).toHaveAttribute('data-effect', 'orbit')
      }
      if (engine === 'elegant') {
        await page.getByLabel('Filter effects').selectOption('elegant')
        await expect(canvas).toHaveAttribute('data-effect', 'liquid')
      }
      await expect(canvas).toHaveAttribute('data-renderer', 'webgl')
      await page.evaluate(() => {
        window.testLoss = window.testGL.getExtension('WEBGL_lose_context')!
        window.testLoss.loseContext()
      })
      await expect(canvas).toHaveAttribute('data-renderer', 'canvas2d')
      await expect(page.locator('.enginechip')).toContainText('fallback')
      await page.waitForTimeout(300)
      await page.evaluate(() => window.testLoss.restoreContext())
      await expect(canvas).toHaveAttribute('data-renderer', 'webgl')
      await expect(canvas).toHaveAttribute(
        'data-effect',
        engine === 'elegant'
          ? 'liquid'
          : engine === 'three'
            ? 'orbit'
            : 'terrain',
      )
      await expect(canvas).toHaveAttribute(
        'data-engine',
        engine !== 'native' ? 'three' : 'webgl',
      )
    },
  )
test('runs signal analysis with the worker fallback when AudioWorklet is unavailable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(BaseAudioContext.prototype, 'audioWorklet', {
      get: () => undefined,
      configurable: true,
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play demo', exact: true }).click()
  await page.getByRole('button', { name: 'Diagnostics' }).click()
  await expect(page.locator('.debug')).toContainText('AnalyserNode')
  await expect
    .poll(() =>
      page
        .locator('.debug meter')
        .evaluateAll((items) =>
          Math.max(...items.map((m) => (m as HTMLMeterElement).value)),
        ),
    )
    .toBeGreaterThan(0.01)
})
test('an idle playing studio enters presentation mode and wakes on pointer activity', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Play demo', exact: true }).click()
  await expect(page.locator('.app')).toHaveClass(/immersive/, { timeout: 8000 })
  await page.mouse.move(2, 3)
  await expect(page.locator('.app')).not.toHaveClass(/immersive/)
})

test('locks the debug clock to all three synthesized source signals', async ({
  page,
}) => {
  await page.goto('/')
  for (const [i, bpm] of [128, 90, 72].entries()) {
    await page.getByRole('button', { name: 'Library', exact: true }).click()
    await page.locator('.q-track').nth(i).click()
    await page.getByRole('button', { name: 'Studio', exact: true }).click()
    if (!(await page.locator('.debug').count()))
      await page.getByRole('button', { name: 'Diagnostics' }).click()
    await expect
      .poll(
        async () => {
          const label = await page.locator('.debug').innerText()
          const observed = Number(label.match(/([\d.]+) BPM/)?.[1])
          return Math.abs(bpm - observed)
        },
        { timeout: 12000 },
      )
      .toBeLessThanOrEqual(2)
  }
})
