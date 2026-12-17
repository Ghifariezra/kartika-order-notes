import { expect, test } from '@playwright/test'
import type { CateringOrder } from '../src/api/orders'
import { mockApi } from './support/mock-api'

const sampleOrders: CateringOrder[] = [
  {
    id: '101',
    user_id: 'u1',
    event_label: 'Seminar Pendidikan',
    source_channel: 'whatsapp',
    delivery_address: 'Gedung Serbaguna Nusantara',
    total_amount: '2400000',
    notes: 'Mohon tepat waktu.',
    created_at: '2026-12-10T08:00:00.000Z',
    updated_at: '2026-12-10T08:00:00.000Z',
    services: [
      {
        id: '202',
        order_id: '101',
        service_date: '2026-12-20',
        meal_period: 'malam',
        ready_time: '18:30',
        portion_count: 60,
        serving_style: 'prasmanan',
        package_name: 'Paket Malam',
        unit_price: '25000',
        service_amount: '1500000',
        notes: null,
        created_at: '2026-12-10T08:00:00.000Z',
        updated_at: '2026-12-10T08:00:00.000Z',
        menu_items: [
          {
            id: '302',
            service_id: '202',
            item_name: 'Rendang Sapi',
            quantity: null,
            quantity_unit: null,
            sort_order: 1,
            notes: null,
            created_at: '2026-12-10T08:00:00.000Z',
          },
        ],
      },
      {
        id: '201',
        order_id: '101',
        service_date: '2026-12-20',
        meal_period: 'pagi',
        ready_time: '07:00',
        portion_count: 40,
        serving_style: 'nasi_kotak',
        package_name: 'Paket Pagi',
        unit_price: '22500',
        service_amount: '900000',
        notes: null,
        created_at: '2026-12-10T08:00:00.000Z',
        updated_at: '2026-12-10T08:00:00.000Z',
        menu_items: [
          {
            id: '301',
            service_id: '201',
            item_name: 'Nasi Uduk',
            quantity: null,
            quantity_unit: null,
            sort_order: 1,
            notes: null,
            created_at: '2026-12-10T08:00:00.000Z',
          },
        ],
      },
    ],
  },
  {
    id: '102',
    user_id: 'u1',
    event_label: 'Rapat Komite Sekolah',
    source_channel: 'tiktok',
    delivery_address: 'SMA Negeri 1 Selatan',
    total_amount: '1250000',
    notes: null,
    created_at: '2026-12-11T08:00:00.000Z',
    updated_at: '2026-12-11T08:00:00.000Z',
    services: [
      {
        id: '203',
        order_id: '102',
        service_date: '2026-12-19',
        meal_period: 'siang',
        ready_time: '12:00',
        portion_count: 50,
        serving_style: 'nasi_kotak',
        package_name: null,
        unit_price: '25000',
        service_amount: '1250000',
        notes: null,
        created_at: '2026-12-11T08:00:00.000Z',
        updated_at: '2026-12-11T08:00:00.000Z',
        menu_items: [
          {
            id: '303',
            service_id: '203',
            item_name: 'Ayam Bakar',
            quantity: null,
            quantity_unit: null,
            sort_order: 1,
            notes: null,
            created_at: '2026-12-11T08:00:00.000Z',
          },
        ],
      },
    ],
  },
]

test.describe('daftar pesanan dan detail (Issue #13)', () => {
  test('menampilkan daftar urut tanggal dan jadwal pagi -> siang -> malam', async ({ page }) => {
    await mockApi(page, { authenticated: true, orders: sampleOrders })

    await page.goto('./#/orders')

    await expect(page.getByRole('heading', { name: 'Daftar Pesanan' })).toBeVisible()
    const cardMenus = page.getByText(/Ayam Bakar|Nasi Uduk|Rendang Sapi/)
    await expect(cardMenus).toHaveCount(3)
    await expect(cardMenus.nth(0)).toHaveText('Ayam Bakar')
    await expect(cardMenus.nth(1)).toHaveText('Nasi Uduk')
    await expect(cardMenus.nth(2)).toHaveText('Rendang Sapi')
  })

  test('pencarian menu/alamat, hasil kosong "tidak ditemukan", dan reset', async ({ page }) => {
    await mockApi(page, { authenticated: true, orders: sampleOrders })

    await page.goto('./#/orders')
    await expect(page.getByText('Rapat Komite Sekolah')).toBeVisible()

    const searchInput = page.getByLabel('Cari pesanan')
    await searchInput.fill('Ayam Bakar')
    await page.getByRole('button', { name: 'Cari', exact: true }).click()

    await expect(page.getByText('Rapat Komite Sekolah')).toBeVisible()
    await expect(page.getByText('Seminar Pendidikan')).not.toBeVisible()

    await searchInput.fill('Gedung Serbaguna')
    await page.getByRole('button', { name: 'Cari', exact: true }).click()

    await expect(page.getByText('Seminar Pendidikan').first()).toBeVisible()
    await expect(page.getByText('Rapat Komite Sekolah')).not.toBeVisible()

    await searchInput.fill('zzz-tidak-ada')
    await page.getByRole('button', { name: 'Cari', exact: true }).click()

    await expect(page.getByText('Pesanan tidak ditemukan')).toBeVisible()
    await page.getByRole('button', { name: 'Reset pencarian' }).click()
    await expect(page.getByText('Rapat Komite Sekolah')).toBeVisible()
  })

  test('buka detail pesanan menampilkan ringkasan header lengkap dari GET /orders/:orderId', async ({
    page,
  }) => {
    await mockApi(page, { authenticated: true, orders: sampleOrders })

    await page.goto('./#/orders')
    await expect(page.getByText('Seminar Pendidikan').first()).toBeVisible()

    // Urutan pertama pada Jadwal Dapur adalah pesanan tanggal 19 Des (Rapat Komite Sekolah).
    await page.getByRole('button', { name: 'Kelola jadwal' }).first().click()

    await expect(page).toHaveURL(/#\/orders\/102\/services/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Rapat Komite Sekolah' }),
    ).toBeVisible()
    await expect(page.getByText(/ORDER #102/)).toBeVisible()
    await expect(page.getByText('SMA Negeri 1 Selatan')).toBeVisible()
    await expect(page.getByText(/1\.250\.000/).first()).toBeVisible()
    await expect(page.getByText('Ayam Bakar')).toBeVisible()
  })
})
