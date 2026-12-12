import { expect, test } from '@playwright/test'
import { mockApi } from './support/mock-api'

test.describe('autentikasi', () => {
  test('belum login -> diarahkan ke halaman masuk', async ({ page }) => {
    await mockApi(page)

    await page.goto('./#/orders')

    await expect(page).toHaveURL(/#\/auth\/sign-in/)
    await expect(page.getByRole('heading', { name: 'Masuk ke workspace' })).toBeVisible()
  })

  test('login berhasil -> masuk ke /orders', async ({ page }) => {
    await mockApi(page)
    await page.goto('./#/auth/sign-in')

    await page.getByLabel('Email').fill('budi@example.com')
    await page.getByLabel('Kata sandi').fill('password-panjang-123')
    await page.getByRole('button', { name: 'Masuk' }).click()

    await expect(page).toHaveURL(/#\/orders/)
  })

  test('login gagal -> pesan error tampil dan tetap di halaman masuk', async ({ page }) => {
    await mockApi(page, { signInError: 'Email atau kata sandi salah.' })
    await page.goto('./#/auth/sign-in')

    await page.getByLabel('Email').fill('budi@example.com')
    await page.getByLabel('Kata sandi').fill('password-salah-123')
    await page.getByRole('button', { name: 'Masuk' }).click()

    await expect(page.getByText('Email atau kata sandi salah.')).toBeVisible()
    await expect(page).toHaveURL(/#\/auth\/sign-in/)
  })

  test('sudah login -> halaman masuk melempar ke /orders', async ({ page }) => {
    await mockApi(page, { authenticated: true })

    await page.goto('./#/auth/sign-in')

    await expect(page).toHaveURL(/#\/orders/)
  })

  test('daftar: konfirmasi kata sandi tidak sama ditolak di klien', async ({ page }) => {
    await mockApi(page)
    await page.goto('./#/auth/sign-up')

    await page.getByLabel('Nama lengkap').fill('Budi Santoso')
    await page.getByLabel('Email').fill('budi@example.com')
    await page.getByLabel('Kata sandi', { exact: true }).fill('password-panjang-123')
    await page.getByLabel('Konfirmasi kata sandi').fill('password-panjang-456')
    await page.getByRole('button', { name: 'Daftar' }).click()

    await expect(page.getByText('Konfirmasi kata sandi tidak sama.')).toBeVisible()
  })
})

test.describe('navigasi', () => {
  test('rute tak dikenal -> halaman 404', async ({ page }) => {
    await mockApi(page)

    await page.goto('./#/tidak-ada')

    await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible()
  })

  test('API mati -> layar "Sesi belum dapat diverifikasi" dengan tombol coba lagi', async ({
    page,
  }) => {
    await page.route('http://127.0.0.1:4010/**', (route) => route.abort('connectionrefused'))

    await page.goto('./#/orders')

    await expect(page.getByText('Sesi belum dapat diverifikasi')).toBeVisible()
    await expect(page.getByRole('button', { name: /coba lagi/i })).toBeVisible()
  })
})
