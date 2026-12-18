import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CateringOrder, PaginatedResult } from '@/api/orders'
import * as ordersApi from '@/api/orders'
import { OrdersPage } from '@/features/orders/orders-page'

vi.mock('@/api/orders', async () => {
  const actual = await vi.importActual<typeof import('@/api/orders')>('@/api/orders')
  return {
    ...actual,
    listCateringOrders: vi.fn(),
  }
})

function renderOrdersPage() {
  return render(
    <MemoryRouter>
      <OrdersPage />
    </MemoryRouter>,
  )
}

function makeOrder(overrides: Partial<CateringOrder> = {}): CateringOrder {
  return {
    id: '101',
    user_id: '1',
    event_label: 'Pengajian Sekolah',
    source_channel: 'whatsapp',
    delivery_address: 'Jl. Merdeka No. 10',
    total_amount: '1500000',
    notes: null,
    created_at: '2026-12-10T08:00:00.000Z',
    updated_at: '2026-12-10T08:00:00.000Z',
    services: [
      {
        id: '201',
        order_id: '101',
        service_date: '2026-12-20',
        meal_period: 'malam',
        ready_time: '18:30',
        portion_count: 40,
        serving_style: 'prasmanan',
        package_name: 'Paket A',
        unit_price: '25000',
        service_amount: '1000000',
        notes: null,
        created_at: '2026-12-10T08:00:00.000Z',
        updated_at: '2026-12-10T08:00:00.000Z',
        menu_items: [
          {
            id: '301',
            service_id: '201',
            item_name: 'Rendang Daging',
            quantity: null,
            quantity_unit: null,
            sort_order: 1,
            notes: null,
            created_at: '2026-12-10T08:00:00.000Z',
          },
        ],
      },
      {
        id: '202',
        order_id: '101',
        service_date: '2026-12-20',
        meal_period: 'pagi',
        ready_time: '07:00',
        portion_count: 30,
        serving_style: 'nasi_kotak',
        package_name: null,
        unit_price: null,
        service_amount: '500000',
        notes: null,
        created_at: '2026-12-10T08:00:00.000Z',
        updated_at: '2026-12-10T08:00:00.000Z',
        menu_items: [
          {
            id: '302',
            service_id: '202',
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
    ...overrides,
  }
}

function makePaginated(items: CateringOrder[]): PaginatedResult<CateringOrder> {
  return {
    items,
    pagination: {
      page: 1,
      limit: 20,
      total: items.length,
      total_pages: items.length > 0 ? 1 : 0,
    },
  }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('OrdersPage', () => {
  it('shows contextual guide link', async () => {
    vi.mocked(ordersApi.listCateringOrders).mockResolvedValue(makePaginated([makeOrder()]))
    renderOrdersPage()
    await screen.findByText('Nasi Uduk')
    expect(screen.getAllByRole('link', { name: 'Panduan halaman ini' })[0]).toHaveAttribute(
      'href',
      '/guide?tab=pesanan',
    )
  })

  it('groups schedule by date heading', async () => {
    vi.mocked(ordersApi.listCateringOrders).mockResolvedValue(makePaginated([makeOrder()]))
    renderOrdersPage()
    await screen.findByText('Nasi Uduk')
    const dateHeadings = screen.getAllByRole('heading', { level: 2 })
    expect(dateHeadings).toHaveLength(1)
    expect(dateHeadings[0]).toHaveTextContent('20 Desember 2026')
    expect(screen.getByText('2 jadwal')).toBeInTheDocument()
  })

  it('mengurutkan jadwal berdasarkan tanggal menaik dan urutan pagi < siang < malam', async () => {
    const orderHariKedua = makeOrder({
      id: '102',
      event_label: 'Rapat Guru',
      delivery_address: 'Aula SMA 2',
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
          unit_price: null,
          service_amount: null,
          notes: null,
          created_at: '2026-12-10T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
          menu_items: [
            {
              id: '303',
              service_id: '203',
              item_name: 'Ayam Bakar',
              quantity: null,
              quantity_unit: null,
              sort_order: 1,
              notes: null,
              created_at: '2026-12-10T08:00:00.000Z',
            },
          ],
        },
      ],
    })
    const orderHariPertamaDenganPagiDanMalam = makeOrder()

    vi.mocked(ordersApi.listCateringOrders).mockResolvedValue(
      makePaginated([orderHariPertamaDenganPagiDanMalam, orderHariKedua]),
    )

    renderOrdersPage()

    expect(await screen.findByText('Rapat Guru')).toBeInTheDocument()

    const menuItemsOrder = screen.getAllByText(/Ayam Bakar|Nasi Uduk|Rendang Daging/)
    expect(menuItemsOrder.map((el) => el.textContent)).toEqual([
      'Ayam Bakar',
      'Nasi Uduk',
      'Rendang Daging',
    ])

    const headings = screen.getAllByRole('heading', { level: 3 })
    expect(headings.map((el) => el.textContent)).toEqual([
      'Rapat Guru',
      'Pengajian Sekolah',
      'Pengajian Sekolah',
    ])
  })

  it('mengirim kata kunci pencarian yang di-trim ke listCateringOrders', async () => {
    const user = userEvent.setup()
    vi.mocked(ordersApi.listCateringOrders)
      .mockResolvedValueOnce(makePaginated([makeOrder()]))
      .mockResolvedValueOnce(
        makePaginated([
          makeOrder({
            id: '109',
            event_label: 'Syukuran Gedung',
            delivery_address: 'Gedung Serbaguna',
          }),
        ]),
      )

    renderOrdersPage()
    await screen.findAllByText('Pengajian Sekolah')

    await user.type(screen.getByLabelText('Cari pesanan'), '  Gedung Serbaguna  ')
    await user.click(screen.getByRole('button', { name: 'Cari' }))

    await waitFor(() => {
      expect(ordersApi.listCateringOrders).toHaveBeenLastCalledWith({
        q: 'Gedung Serbaguna',
        source_channel: undefined,
        date_from: undefined,
        date_to: undefined,
        page: 1,
        limit: 20,
      })
    })
    expect(await screen.findAllByText('Syukuran Gedung')).not.toHaveLength(0)
  })

  it('memvalidasi rentang tanggal dan menyembunyikan jadwal di luar rentang pada tab Jadwal Dapur', async () => {
    const user = userEvent.setup()
    const multiDayOrder = makeOrder({
      id: '105',
      event_label: 'Acara Dua Hari',
      services: [
        {
          id: '205',
          order_id: '105',
          service_date: '2026-12-18',
          meal_period: 'pagi',
          ready_time: '07:00',
          portion_count: 25,
          serving_style: 'nasi_kotak',
          package_name: null,
          unit_price: null,
          service_amount: null,
          notes: null,
          created_at: '2026-12-10T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
          menu_items: [
            {
              id: '305',
              service_id: '205',
              item_name: 'Soto Ayam',
              quantity: null,
              quantity_unit: null,
              sort_order: 1,
              notes: null,
              created_at: '2026-12-10T08:00:00.000Z',
            },
          ],
        },
        {
          id: '206',
          order_id: '105',
          service_date: '2026-12-22',
          meal_period: 'siang',
          ready_time: '12:00',
          portion_count: 35,
          serving_style: 'prasmanan',
          package_name: null,
          unit_price: null,
          service_amount: null,
          notes: null,
          created_at: '2026-12-10T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
          menu_items: [
            {
              id: '306',
              service_id: '206',
              item_name: 'Empal Gentong',
              quantity: null,
              quantity_unit: null,
              sort_order: 1,
              notes: null,
              created_at: '2026-12-10T08:00:00.000Z',
            },
          ],
        },
      ],
    })

    vi.mocked(ordersApi.listCateringOrders)
      .mockResolvedValueOnce(makePaginated([multiDayOrder]))
      .mockResolvedValueOnce(makePaginated([multiDayOrder]))

    renderOrdersPage()
    await screen.findByText('Soto Ayam')

    await user.click(screen.getByRole('button', { name: /filter/i }))
    await user.type(screen.getByLabelText('Dari tanggal'), '2026-12-25')
    await user.type(screen.getByLabelText('Sampai tanggal'), '2026-12-20')
    await user.click(screen.getByRole('button', { name: 'Cari' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Tanggal mulai tidak boleh setelah tanggal akhir.',
    )
    expect(ordersApi.listCateringOrders).toHaveBeenCalledTimes(1)

    await user.clear(screen.getByLabelText('Dari tanggal'))
    await user.type(screen.getByLabelText('Dari tanggal'), '2026-12-21')
    await user.clear(screen.getByLabelText('Sampai tanggal'))
    await user.type(screen.getByLabelText('Sampai tanggal'), '2026-12-23')
    await user.click(screen.getByRole('button', { name: 'Cari' }))

    await waitFor(() => {
      expect(ordersApi.listCateringOrders).toHaveBeenLastCalledWith({
        q: undefined,
        source_channel: undefined,
        date_from: '2026-12-21',
        date_to: '2026-12-23',
        page: 1,
        limit: 20,
      })
    })
    expect(screen.queryByText('Soto Ayam')).not.toBeInTheDocument()
    expect(screen.getByText('Empal Gentong')).toBeInTheDocument()
  })

  it('menampilkan state "Pesanan tidak ditemukan" dan dapat direset', async () => {
    const user = userEvent.setup()
    vi.mocked(ordersApi.listCateringOrders)
      .mockResolvedValueOnce(makePaginated([makeOrder()]))
      .mockResolvedValueOnce(makePaginated([]))
      .mockResolvedValueOnce(makePaginated([makeOrder()]))

    renderOrdersPage()
    await screen.findAllByText('Pengajian Sekolah')

    await user.type(screen.getByLabelText('Cari pesanan'), 'menu-tidak-ada')
    await user.click(screen.getByRole('button', { name: 'Cari' }))

    expect(await screen.findByText('Pesanan tidak ditemukan')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reset pencarian' }))

    expect(await screen.findAllByText('Pengajian Sekolah')).not.toHaveLength(0)
    expect(ordersApi.listCateringOrders).toHaveBeenLastCalledWith({
      q: undefined,
      source_channel: undefined,
      date_from: undefined,
      date_to: undefined,
      page: 1,
      limit: 20,
    })
  })

  it('menyembunyikan daftar lama ketika request berikutnya gagal', async () => {
    const user = userEvent.setup()
    vi.mocked(ordersApi.listCateringOrders)
      .mockResolvedValueOnce(makePaginated([makeOrder()]))
      .mockRejectedValueOnce(new Error('Koneksi API terputus.'))

    renderOrdersPage()
    await screen.findAllByText('Pengajian Sekolah')

    await user.type(screen.getByLabelText('Cari pesanan'), 'error')
    await user.click(screen.getByRole('button', { name: 'Cari' }))

    expect(await screen.findByText('Koneksi API terputus.')).toBeInTheDocument()
    expect(screen.queryByText('Pengajian Sekolah')).not.toBeInTheDocument()
  })
})
