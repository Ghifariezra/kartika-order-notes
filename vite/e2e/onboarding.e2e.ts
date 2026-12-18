import { expect, type Page, test } from '@playwright/test'
import { mockApi } from './support/mock-api'

async function expectPopoverInsideViewport(page: Page) {
  const popover = page.locator('.driver-popover')
  await expect(popover).toBeVisible()
  const box = await popover.boundingBox()
  const viewport = page.viewportSize()
  expect(box).not.toBeNull()
  expect(viewport).not.toBeNull()
  if (!box || !viewport) return
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1)
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1)
}

test.describe('tutorial onboarding', () => {
  test('muncul otomatis, bisa dinavigasi sampai selesai, lalu tidak muncul lagi', async ({
    page,
  }) => {
    await mockApi(page, { authenticated: true, onboardingDone: false })
    await page.goto('#/orders')

    const progress = page.locator('.driver-popover-progress-text')
    await expect(progress).toHaveText('1 dari 5')
    await expectPopoverInsideViewport(page)
    await expect(page.getByRole('button', { name: 'Lewati' })).toBeVisible()

    for (let step = 2; step <= 5; step += 1) {
      await page.getByRole('button', { name: 'Lanjut' }).click()
      await expect(progress).toHaveText(`${step} dari 5`)
      await expectPopoverInsideViewport(page)
    }
    await page.getByRole('button', { name: 'Sebelumnya' }).click()
    await expect(progress).toHaveText('4 dari 5')
    await page.getByRole('button', { name: 'Lanjut' }).click()
    await page.getByRole('button', { name: 'Selesai' }).click()
    await expect(page.locator('.driver-popover')).toHaveCount(0)

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Daftar Pesanan' })).toBeVisible()
    await page.waitForTimeout(800)
    await expect(page.locator('.driver-popover')).toHaveCount(0)
  })

  test('Ulangi Tutorial dari halaman Panduan dan Lewati menutupnya', async ({ page }) => {
    await mockApi(page, { authenticated: true })
    await page.goto('#/guide')
    await page.getByRole('button', { name: 'Ulangi Tutorial' }).last().click()
    await expect(page.locator('.driver-popover-progress-text')).toHaveText('1 dari 5')
    await page.getByRole('button', { name: 'Lewati' }).click()
    await expect(page.locator('.driver-popover')).toHaveCount(0)
  })
})
