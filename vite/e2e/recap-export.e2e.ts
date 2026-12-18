import { expect, test } from '@playwright/test'
import { expectNoHorizontalOverflow, maybeScreenshot, reportOrders } from './support/fixtures'
import { mockApi } from './support/mock-api'

test.describe('ekspor rekap bulanan', () => {
  test('unduh CSV dan Excel dari bulan terpilih', async ({ page }) => {
    await mockApi(page, { authenticated: true, orders: reportOrders })
    await page.goto('#/recap?month=2026-12')
    await expect(page.getByText('Unduh Laporan')).toBeVisible()
    const clippedValues = await page
      .locator('[data-slot="stat-value"]')
      .evaluateAll((nodes) => nodes.filter((node) => node.scrollWidth > node.clientWidth).length)
    expect(clippedValues, 'angka KPI tidak boleh terpotong').toBe(0)

    const csvDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: /^CSV/ }).click()
    const csv = await csvDownload
    expect(csv.suggestedFilename()).toBe('rekap-masakan-kartika-2026-12.csv')
    const csvPath = await csv.path()
    const { readFileSync } = await import('node:fs')
    const csvText = readFileSync(csvPath, 'utf8')
    expect(csvText.startsWith('﻿No Pesanan,')).toBe(true)
    expect(csvText).toContain('"SDN 2 Bandung, Jl. Merdeka No. ""5"", Sumur Bandung"')

    const xlsxDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: /Excel \(\.xlsx\)/ }).click()
    const xlsx = await xlsxDownload
    expect(xlsx.suggestedFilename()).toBe('rekap-masakan-kartika-2026-12.xlsx')
    const header = readFileSync(await xlsx.path())
      .subarray(0, 2)
      .toString('latin1')
    expect(header).toBe('PK')
    await expectNoHorizontalOverflow(page)
  })

  test('nominal KPI besar tidak terpecah di tengah angka pada laptop 1280px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    const bigOrder = { ...reportOrders[0], id: '31', total_amount: '12700000' }
    await mockApi(page, { authenticated: true, orders: [bigOrder] })
    await page.goto('#/recap?month=2026-12')
    const value = page.locator('[data-slot="stat-value"]', { hasText: '12.700.000' })
    await expect(value).toBeVisible()
    const numberLineCount = await value.evaluate((node) => {
      const text = node.firstChild
      if (!text) return 0
      const start = (text.textContent ?? '').indexOf('12.700.000')
      const range = document.createRange()
      range.setStart(text, start)
      range.setEnd(text, start + '12.700.000'.length)
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size
    })
    expect(numberLineCount, 'angka nominal harus utuh di satu baris').toBe(1)
  })

  test('pratinjau laporan PDF menampilkan KPI dan tabel', async ({ page }, testInfo) => {
    await mockApi(page, { authenticated: true, orders: reportOrders })
    await page.goto('#/recap?month=2026-12')
    await page.getByRole('link', { name: /Lihat & Unduh PDF/ }).click()

    await expect(page.getByText('Laporan Rekap Pesanan Bulanan')).toBeVisible()
    await expect(page.getByText('Desember 2026').first()).toBeVisible()
    await expect(page.getByRole('cell', { name: /Syukuran Akhir Semester/ })).toBeVisible()
    await expect(page.getByText('Rp 4.000.000').first()).toBeVisible()
    await expect(page).toHaveTitle('Rekap Masakan Kartika - Desember 2026')
    await expectNoHorizontalOverflow(page)
    await maybeScreenshot(page, 'recap-report', testInfo.project.name)

    if (testInfo.project.name === 'chromium') {
      await page.emulateMedia({ media: 'print' })
      await page.pdf({ format: 'A4', path: 'test-results/visual/recap-report.pdf' })
      await page.emulateMedia({ media: 'screen' })
    }

    await page.getByRole('link', { name: /Kembali ke Rekap/ }).click()
    await expect(page.getByRole('heading', { name: 'Rekap Bulanan' })).toBeVisible()
    await expect(page.getByLabel('Pilih bulan rekap')).toHaveValue('2026-12')
  })

  test('bulan kosong menonaktifkan CSV/Excel tapi PDF tetap bisa', async ({ page }) => {
    await mockApi(page, { authenticated: true, orders: reportOrders })
    await page.goto('#/recap?month=2026-10')
    await expect(page.getByText('Unduh Laporan')).toBeVisible()
    await expect(page.getByRole('button', { name: /^CSV/ })).toBeDisabled()
    await expect(page.getByRole('button', { name: /Excel \(\.xlsx\)/ })).toBeDisabled()
    await page.getByRole('link', { name: /Lihat & Unduh PDF/ }).click()
    await expect(page.getByText('Tidak ada pesanan pada bulan ini.')).toBeVisible()
  })
})
