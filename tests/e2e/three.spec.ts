import { test, expect } from '@playwright/test'
test.use({ locale: 'en-US' })
test('switches the same effect between engines and renders all ten Three.js gallery entries', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/')
  const selector = page.getByLabel('Filter effects'),
    stage = page.locator('.stage canvas'),
    presets = page.locator('.preset')
  await page.getByRole('button', { name: 'Orbital Ring' }).click()
  await expect(stage).toHaveAttribute('data-engine', 'canvas2d')
  await selector.selectOption('three')
  await expect(stage).toHaveAttribute('data-engine', 'three')
  await expect(stage).toHaveAttribute('data-effect', 'orbit')
  await expect(presets).toHaveCount(10)
  for (const button of await presets.all()) {
    const img = button.locator('img')
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0)
    const id = (await img.getAttribute('src'))!.match(
      /art\/three\/(\w+)\.webp$/,
    )![1]
    await button.click()
    await expect(stage).toHaveAttribute('data-effect', id)
    await expect(stage).toHaveAttribute('data-engine', 'three')
    await expect(page.locator('.enginechip')).toContainText('Three.js')
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
  }
  await selector.selectOption('all')
  await expect(stage).toHaveAttribute('data-engine', 'canvas2d')
  await expect(stage).toHaveAttribute('data-effect', 'type')
  expect(errors).toEqual([])
})
