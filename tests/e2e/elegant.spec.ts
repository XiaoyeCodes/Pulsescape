import { test, expect } from '@playwright/test'
test.use({ locale: 'en-US' })
test('opens the elegant collection, orbits all five subjects and restores shared scenes', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/')
  await page.getByLabel('Filter effects').selectOption('elegant')
  const stage = page.locator('.stage canvas'),
    cards = page.locator('.preset')
  await expect(cards).toHaveCount(5)
  for (const card of await cards.all()) {
    await card.click()
    const id = (await card.locator('img').getAttribute('src'))!
      .split('/')
      .pop()!
      .split('.')[0]
    await expect(stage).toHaveAttribute('data-effect', id)
    await expect(stage).toHaveAttribute('data-engine', 'three')
    const size = await stage.boundingBox()
    expect(size!.width / size!.height).toBeCloseTo(16 / 9, 1)
    const x = size!.x + size!.width * 0.6,
      y = size!.y + size!.height * 0.5
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 55, y + 18, { steps: 6 })
    await page.mouse.up()
    await page.mouse.wheel(0, 95)
    await stage.dblclick()
  }
  await page.getByRole('button', { name: 'Controls', exact: true }).click()
  await expect(
    page.getByText('Beam intensity', { exact: false }).first(),
  ).toBeVisible()
  await page.goto(
    '/#scene=' +
      encodeURIComponent(
        JSON.stringify({
          v: 1,
          effect: 'silk',
          engine: 'elegant',
          palette: 'aurora',
          values: { count: 2 },
        }),
      ),
  )
  await page.reload()
  await expect(stage).toHaveAttribute('data-effect', 'silk')
  await expect(stage).toHaveAttribute('data-engine', 'three')
  await expect(page.getByLabel('Filter effects')).toHaveValue('elegant')
  await page.getByLabel('Filter effects').selectOption('all')
  await expect(stage).toHaveAttribute('data-effect', 'terrain')
  expect(errors).toEqual([])
})
test('runs the independent demo and all five teaching entries with silent file and mock mic inputs', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (let i = 1; i <= 5; i++) {
    await page.goto('/elegant/stage-' + i + '/index.html?effect=astrolabe')
    await expect(page.locator('.surface canvas')).toBeVisible()
    await expect(page.locator('article li')).toHaveCount(3)
    await expect(page.locator('nav a[aria-current=page]')).toContainText(
      String(i),
    )
  }
  await page.goto('/elegant/index.html')
  await page.locator('#effect').selectOption('water')
  await expect(page.locator('.frame h2')).toHaveText('静水涟漪')
  await page.locator('#file').setInputFiles('tests/fixtures/pulse.wav')
  await expect(page.getByRole('status')).toContainText('pulse.wav')
  await page.locator('#stop').click()
  await context.grantPermissions(['microphone'])
  await page.locator('#mic').click()
  await expect(page.getByRole('status')).toContainText('监听静音')
  await page.locator('#stop').click()
  await expect(page.getByRole('status')).toHaveText('待机')
  expect(errors).toEqual([])
})
