import { expect, test } from '@playwright/test'
import { expectNoHorizontalOverflow, maybeScreenshot, reportOrders } from './support/fixtures'
import { mockApi } from './support/mock-api'

test.describe('validasi visual & overflow', () => {
  test('halaman masuk dan daftar', async ({ page }, testInfo) => {
    await mockApi(page)
    await page.goto('#/auth/sign-in')
    await expect(page.getByRole('heading', { name: 'Masuk ke aplikasi' })).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await maybeScreenshot(page, 'sign-in', testInfo.project.name)
    await page.goto('#/auth/sign-up')
    await expect(page.getByRole('heading', { name: 'Buat akun baru' })).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await maybeScreenshot(page, 'sign-up', testInfo.project.name)
  })

  test('halaman utama setelah masuk', async ({ page }, testInfo) => {
    await mockApi(page, { authenticated: true, orders: reportOrders })
    const pages: [string, string, string][] = [
      ['#/orders', 'Daftar Pesanan', 'orders'],
      ['#/orders/new', 'Tempel Chat Pesanan', 'orders-new'],
      ['#/orders/new?mode=manual', 'Periksa & Koreksi Pesanan', 'orders-new-manual'],
      ['#/orders/11/services', 'Syukuran Akhir Semester SDN 2', 'order-services'],
      ['#/recap?month=2026-12', 'Rekap Bulanan', 'recap'],
      ['#/guide', 'Panduan Penggunaan', 'guide'],
    ]
    for (const [url, heading, name] of pages) {
      await page.goto(url)
      // Hash berubah pada route yang sama tidak me-mount ulang halaman; muat ulang agar state awal sesuai URL.
      await page.reload()
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
      await page.waitForTimeout(300)
      await expectNoHorizontalOverflow(page)
      await maybeScreenshot(page, name, testInfo.project.name)
    }
  })

  test('chip bulan dan contoh chat minimal 44px', async ({ page }) => {
    await mockApi(page, { authenticated: true, orders: reportOrders })
    await page.goto('#/recap?month=2026-12')
    const monthChip = page.getByRole('button', { name: 'Desember 2026' })
    await expect(monthChip).toBeVisible()
    expect((await monthChip.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)

    await page.goto('#/orders/new')
    await page.reload()
    const presets = page
      .getByText('Contoh chat cepat untuk dicoba:')
      .locator('..')
      .getByRole('button')
    await expect(presets.first()).toBeVisible()
    for (const box of await presets.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().height),
    )) {
      expect(box).toBeGreaterThanOrEqual(44)
    }
  })

  test('langkah-langkah tutorial', async ({ page }, testInfo) => {
    await mockApi(page, { authenticated: true, orders: reportOrders, onboardingDone: false })
    await page.goto('#/orders')
    for (let step = 1; step <= 5; step += 1) {
      await expect(page.locator('.driver-popover-progress-text')).toHaveText(`${step} dari 5`)
      await page.waitForTimeout(450)
      await maybeScreenshot(page, `tour-${step}`, testInfo.project.name)
      if (step < 5) await page.getByRole('button', { name: 'Lanjut' }).click()
    }
  })
})
