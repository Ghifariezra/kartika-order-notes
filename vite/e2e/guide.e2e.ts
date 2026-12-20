import { expect, test } from '@playwright/test'
import { expectNoHorizontalOverflow } from './support/fixtures'
import { mockApi } from './support/mock-api'

test.describe('halaman panduan', () => {
  test('membuka tab dari query dan berpindah antar tab', async ({ page }) => {
    await mockApi(page, { authenticated: true })
    await page.goto('#/guide?tab=rekap')

    await expect(page.getByRole('tab', { name: 'Rekap & Laporan' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(page.getByRole('heading', { name: 'Unduh Laporan' })).toBeVisible()

    for (const [tab, heading] of [
      ['Ringkasan', 'Alur Utama'],
      ['Catat Chat', 'Catat Pesanan dari Chat'],
      ['Pesanan & Jadwal', 'Melihat Daftar Pesanan'],
      ['Privasi & FAQ', 'Privasi Data'],
    ] as const) {
      await page.getByRole('tab', { name: tab }).click()
      await expect(page.getByRole('heading', { name: heading })).toBeVisible()
      await expectNoHorizontalOverflow(page)
    }
  })

  test('menu Panduan tersedia di navigasi', async ({ page }) => {
    await mockApi(page, { authenticated: true })
    await page.goto('#/orders')
    await page.locator('[data-tour="nav-guide"]:visible').click()
    await expect(page.getByRole('heading', { name: 'Panduan Penggunaan' })).toBeVisible()
  })
})
