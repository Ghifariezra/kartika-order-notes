import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as orderServicesApi from '@/api/order-services'
import type { CateringOrder } from '@/api/orders'
import * as ordersApi from '@/api/orders'
import { OrderServicesPage } from '@/features/orders/order-services-page'

vi.mock('@/api/orders', async () => {
  const actual = await vi.importActual<typeof import('@/api/orders')>('@/api/orders')
  return {
    ...actual,
    getCateringOrder: vi.fn(),
    updateCateringOrder: vi.fn(),
    deleteCateringOrder: vi.fn(),
  }
})

vi.mock('@/api/order-services', async () => {
  const actual =
    await vi.importActual<typeof import('@/api/order-services')>('@/api/order-services')
  return {
    ...actual,
    deleteOrderService: vi.fn(),
    updateOrderService: vi.fn(),
  }
})

function renderOrderServicesPage(orderId = '101') {
  return render(
    <MemoryRouter initialEntries={[`/orders/${orderId}/services`]}>
      <Routes>
        <Route element={<p>Halaman daftar pesanan</p>} path="/orders" />
        <Route element={<OrderServicesPage />} path="/orders/:orderId/services" />
      </Routes>
    </MemoryRouter>,
  )
}

function makeOrderDetail(overrides: Partial<CateringOrder> = {}): CateringOrder {
  return {
    id: '101',
    user_id: '1',
    event_label: 'Seminar Pendidikan Nasional',
    source_channel: 'whatsapp',
    delivery_address: 'Gedung Serbaguna Contoh, Jl. Seminar No. 3',
    total_amount: '2400000',
    notes: 'Minta sambal dipisah untuk kotak.',
    created_at: '2026-12-10T08:00:00.000Z',
    updated_at: '2026-12-10T08:00:00.000Z',
    services: [
      {
        id: '202',
        order_id: '101',
        service_date: '2026-12-15',
        meal_period: 'siang',
        ready_time: '12:00',
        portion_count: 50,
        serving_style: 'prasmanan',
        package_name: 'Paket B',
        unit_price: '35000',
        service_amount: '1750000',
        notes: null,
        created_at: '2026-12-10T08:00:00.000Z',
        updated_at: '2026-12-10T08:00:00.000Z',
        menu_items: [
          {
            id: '302',
            service_id: '202',
            item_name: 'Empal Daging',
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
        service_date: '2026-12-15',
        meal_period: 'pagi',
        ready_time: '07:00',
        portion_count: 30,
        serving_style: 'nasi_kotak',
        package_name: 'Paket Pagi',
        unit_price: '20000',
        service_amount: '600000',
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
    ...overrides,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('OrderServicesPage', () => {
  it('shows contextual guide link', async () => {
    vi.mocked(ordersApi.getCateringOrder).mockResolvedValue(makeOrderDetail())
    renderOrderServicesPage()
    await screen.findByRole('heading', { level: 1, name: 'Seminar Pendidikan Nasional' })
    expect(screen.getAllByRole('link', { name: 'Panduan halaman ini' })[0]).toHaveAttribute(
      'href',
      '/guide?tab=pesanan',
    )
  })

  it('memuat getCateringOrder dan menampilkan ringkasan header pesanan serta jadwal terurut', async () => {
    vi.mocked(ordersApi.getCateringOrder).mockResolvedValue(makeOrderDetail())

    renderOrderServicesPage('101')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Seminar Pendidikan Nasional' }),
    ).toBeInTheDocument()
    expect(ordersApi.getCateringOrder).toHaveBeenCalledWith('101')
    expect(screen.getByText(/Gedung Serbaguna Contoh/)).toBeInTheDocument()
    expect(screen.getByText(/2\.400\.000/)).toBeInTheDocument()
    expect(screen.getByText(/Catatan pesanan: Minta sambal dipisah/)).toBeInTheDocument()
    expect(screen.getByText('WhatsApp')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tambah jadwal' })).toBeInTheDocument()

    const menus = screen.getAllByText(/Nasi Uduk|Empal Daging/)
    expect(menus.map((el) => el.textContent)).toEqual(['Nasi Uduk', 'Empal Daging'])
  })

  it('menolak orderId tidak valid tanpa memanggil getCateringOrder', async () => {
    renderOrderServicesPage('abc')

    expect(
      await screen.findByText('Order ID harus berupa BIGINT positif yang valid.'),
    ).toBeInTheDocument()
    expect(ordersApi.getCateringOrder).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Tambah jadwal' })).not.toBeInTheDocument()
  })

  it('menampilkan error dan menyembunyikan tombol Tambah jadwal saat order tidak ditemukan', async () => {
    vi.mocked(ordersApi.getCateringOrder).mockRejectedValue(new Error('Pesanan tidak ditemukan.'))

    renderOrderServicesPage('999')

    expect(await screen.findByText('Pesanan tidak ditemukan.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tambah jadwal' })).not.toBeInTheDocument()
  })

  it('menghapus jadwal makan saat dikonfirmasi di dialog', async () => {
    const user = userEvent.setup()
    vi.mocked(ordersApi.getCateringOrder).mockResolvedValue(makeOrderDetail())
    vi.mocked(orderServicesApi.deleteOrderService).mockResolvedValue({
      id: '201',
      deleted: true,
    })

    renderOrderServicesPage('101')
    await screen.findByText('Nasi Uduk')

    const deleteButtons = screen.getAllByRole('button', { name: /^Hapus$/ })
    await user.click(deleteButtons[0])
    await user.click(await screen.findByRole('button', { name: 'Ya, hapus jadwal' }))

    await waitFor(() => {
      expect(orderServicesApi.deleteOrderService).toHaveBeenCalledWith('101', '201')
    })
    expect(screen.queryByText('Nasi Uduk')).not.toBeInTheDocument()
    expect(screen.getByText('Empal Daging')).toBeInTheDocument()
    expect(screen.getByText('Jadwal makan berhasil dihapus.')).toBeInTheDocument()
  })

  it('mempertahankan detail pesanan yang sudah dimuat saat reload gagal', async () => {
    const user = userEvent.setup()
    const detail = makeOrderDetail()
    vi.mocked(ordersApi.getCateringOrder)
      .mockResolvedValueOnce(detail)
      .mockRejectedValueOnce(new Error('Gagal memuat ulang pesanan.'))
    vi.mocked(orderServicesApi.updateOrderService).mockResolvedValue(detail.services[1])

    renderOrderServicesPage('101')
    await screen.findByText('Nasi Uduk')

    const editButtons = screen.getAllByRole('button', { name: 'Edit jadwal' })
    await user.click(editButtons[0])
    await user.click(await screen.findByRole('button', { name: 'Simpan perubahan' }))

    expect(await screen.findByText('Gagal memuat ulang pesanan.')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Seminar Pendidikan Nasional' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Nasi Uduk')).toBeInTheDocument()
    expect(screen.getByText('Empal Daging')).toBeInTheDocument()
  })

  it('tetap menampilkan detail pesanan dan jadwal lama selama reload berlangsung', async () => {
    const user = userEvent.setup()
    const detail = makeOrderDetail()
    let resolveReload: ((value: CateringOrder) => void) | undefined
    const pendingReload = new Promise<CateringOrder>((resolve) => {
      resolveReload = resolve
    })

    vi.mocked(ordersApi.getCateringOrder)
      .mockResolvedValueOnce(detail)
      .mockReturnValueOnce(pendingReload)
    vi.mocked(orderServicesApi.updateOrderService).mockResolvedValue(detail.services[1])

    renderOrderServicesPage('101')
    await screen.findByText('Nasi Uduk')

    const editButtons = screen.getAllByRole('button', { name: 'Edit jadwal' })
    await user.click(editButtons[0])
    await user.click(await screen.findByRole('button', { name: 'Simpan perubahan' }))

    await waitFor(() => {
      expect(ordersApi.getCateringOrder).toHaveBeenCalledTimes(2)
    })

    expect(
      screen.getByRole('heading', { level: 1, name: 'Seminar Pendidikan Nasional' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Gedung Serbaguna Contoh/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tambah jadwal' })).toBeInTheDocument()
    expect(screen.getByText('Nasi Uduk')).toBeInTheDocument()
    expect(screen.getByText('Empal Daging')).toBeInTheDocument()
    expect(
      screen.queryByRole('status', { name: 'Mengambil jadwal layanan' }),
    ).not.toBeInTheDocument()

    resolveReload?.(detail)
    await waitFor(() => {
      expect(screen.getByText('Perubahan jadwal makan berhasil disimpan.')).toBeInTheDocument()
    })
  })

  it('memperbarui detail pesanan melalui sheet Edit pesanan', async () => {
    const user = userEvent.setup()
    const detail = makeOrderDetail()
    const updatedDetail = makeOrderDetail({
      event_label: 'Rapat Kerja Tahunan',
      delivery_address: 'Jl. Kenanga Baru No. 8',
      total_amount: '3000000',
    })
    vi.mocked(ordersApi.getCateringOrder).mockResolvedValue(detail)
    vi.mocked(ordersApi.updateCateringOrder).mockResolvedValue(updatedDetail)

    renderOrderServicesPage('101')
    await screen.findByRole('heading', { level: 1, name: 'Seminar Pendidikan Nasional' })

    await user.click(screen.getByRole('button', { name: 'Edit pesanan' }))
    const labelInput = await screen.findByLabelText('Label acara (tanpa nama pribadi)')
    await user.clear(labelInput)
    await user.type(labelInput, 'Rapat Kerja Tahunan')
    const addressInput = screen.getByLabelText('Alamat / lokasi pengiriman *')
    await user.clear(addressInput)
    await user.type(addressInput, 'Jl. Kenanga Baru No. 8')
    const totalInput = screen.getByLabelText('Total nominal (Rp, opsional)')
    await user.clear(totalInput)
    await user.type(totalInput, '3000000')
    await user.click(screen.getByRole('button', { name: 'Simpan perubahan' }))

    await waitFor(() => {
      expect(ordersApi.updateCateringOrder).toHaveBeenCalledWith('101', {
        event_label: 'Rapat Kerja Tahunan',
        source_channel: 'whatsapp',
        delivery_address: 'Jl. Kenanga Baru No. 8',
        total_amount: 3_000_000,
        notes: 'Minta sambal dipisah untuk kotak.',
      })
    })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Rapat Kerja Tahunan' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Jl. Kenanga Baru No. 8')).toBeInTheDocument()
    expect(screen.getByText('Detail pesanan berhasil diperbarui.')).toBeInTheDocument()
  })

  it('menghapus seluruh pesanan dan kembali ke /orders saat dikonfirmasi', async () => {
    const user = userEvent.setup()
    vi.mocked(ordersApi.getCateringOrder).mockResolvedValue(makeOrderDetail())
    vi.mocked(ordersApi.deleteCateringOrder).mockResolvedValue({ id: '101', deleted: true })

    renderOrderServicesPage('101')
    await screen.findByRole('heading', { level: 1, name: 'Seminar Pendidikan Nasional' })

    await user.click(screen.getByRole('button', { name: 'Hapus pesanan' }))
    await user.click(await screen.findByRole('button', { name: 'Ya, hapus pesanan' }))

    await waitFor(() => {
      expect(ordersApi.deleteCateringOrder).toHaveBeenCalledWith('101')
    })
    expect(await screen.findByText('Halaman daftar pesanan')).toBeInTheDocument()
  })
})
