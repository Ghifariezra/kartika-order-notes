import { expect, test } from '@playwright/test'
import { mockApi } from './support/mock-api'

test.describe('baca chat AI & cadangan manual (Issue #9, #15, #16)', () => {
  test('alur utama: tempel chat -> parse-chat live -> koreksi -> simpan POST /orders', async ({
    page,
  }) => {
    await mockApi(page, { authenticated: true, createdOrderId: '555' })

    await page.goto('./#/orders/new')
    await page
      .getByLabel('Teks chat pesanan')
      .fill('Halo Pak Gerry, pesan 50 porsi nasi kotak besok siang jam 12.')
    await page.getByRole('button', { name: 'Baca Chat dengan AI' }).click()

    await expect(page.getByRole('heading', { name: 'Periksa & Koreksi Pesanan' })).toBeVisible()
    await expect(page.getByText('Perlu dicek').first()).toBeVisible()

    await page.getByLabel(/Alamat \/ lokasi pengiriman/).fill('Gedung Serbaguna Merdeka')
    await page.getByRole('button', { name: 'Simpan Pesanan' }).click()

    await expect(
      page.getByRole('heading', { level: 1, name: 'Pesanan Berhasil Disimpan' }),
    ).toBeVisible()
    await expect(page.getByText('Order #555')).toBeVisible()
    await expect(page.getByText('Gedung Serbaguna Merdeka')).toBeVisible()
  })

  test('layanan AI mati (503) -> fallback formulir manual tetap bisa diisi & disimpan', async ({
    page,
  }) => {
    await mockApi(page, {
      authenticated: true,
      createdOrderId: '556',
      parseChatHandler: () => ({
        status: 503,
        body: {
          success: false,
          error: {
            code: 'AI_SERVICE_UNAVAILABLE',
            message: 'Layanan AI tidak merespons. Gunakan formulir manual.',
          },
        },
      }),
    })

    const rawText = 'Pesan 30 porsi prasmanan besok pagi di Aula Sekolah.'
    await page.goto('./#/orders/new')
    await page.getByLabel('Teks chat pesanan').fill(rawText)
    await page.getByRole('button', { name: 'Baca Chat dengan AI' }).click()

    await expect(page.getByText('Layanan AI sedang tidak tersedia')).toBeVisible()
    await page.getByRole('button', { name: 'Isi Formulir Secara Manual' }).click()

    await expect(page.getByRole('heading', { name: 'Periksa & Koreksi Pesanan' })).toBeVisible()
    await expect(page.getByText(rawText)).toBeVisible()

    await page.getByLabel(/Alamat \/ lokasi pengiriman/).fill('Aula Sekolah Negeri 1')
    await page.getByLabel(/Tanggal layanan/).fill('2026-12-21')
    await page.getByRole('button', { name: /^pagi$/i }).click()
    await page.getByLabel(/Jumlah porsi/).fill('30')
    await page.getByLabel('Nama menu 1').fill('Nasi putih')
    await page.getByRole('button', { name: 'Simpan Pesanan' }).click()

    await expect(
      page.getByRole('heading', { level: 1, name: 'Pesanan Berhasil Disimpan' }),
    ).toBeVisible()
    await expect(page.getByText('Order #556')).toBeVisible()
  })
})
