import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MonthlyRecapResult } from '@/api/recap'
import * as recapApi from '@/api/recap'
import { RecapPage } from '@/features/recap/recap-page'
import * as reportExport from '@/features/recap/report/report-export'
import { getCurrentYearMonthJakarta } from '@/lib/recap-calculator'
import { makeFilledRecapResult } from '../../helpers/recap'

vi.mock('@/features/recap/report/report-export', () => ({
  downloadRecapCsv: vi.fn(),
  downloadRecapXlsx: vi.fn(),
}))

vi.mock('@/api/recap', async () => {
  const actual = await vi.importActual<typeof import('@/api/recap')>('@/api/recap')
  return {
    ...actual,
    getMonthlyRecap: vi.fn(),
  }
})

function renderRecapPage(entry = '/recap') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <RecapPage />
    </MemoryRouter>,
  )
}

function makeEmptyResult(month: string, availableMonths: string[] = []): MonthlyRecapResult {
  return {
    recap: {
      from: month,
      to: month,
      items: [
        {
          month,
          orders: 0,
          portions: 0,
          nominal: '0',
          by_meal_period: { pagi: 0, siang: 0, malam: 0 },
          by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
        },
      ],
      summary: { orders: 0, portions: 0, nominal: '0' },
    },
    ordersByMonth: {},
    breakdownByMonth: {
      [month]: {
        byChannel: { whatsapp: 0, tiktok: 0, langsung: 0, lainnya: 0, tidak_disebutkan: 0 },
        orders: [],
      },
    },
    availableMonths,
    truncated: false,
    maxAggregatedOrders: 5000,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('RecapPage', () => {
  it('menyembunyikan kartu metrik Rp0 / Belum ada pesanan ketika request gagal', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockRejectedValue(new Error('Server API bermasalah.'))

    renderRecapPage()

    expect(await screen.findByText('Gagal memuat data rekap bulanan')).toBeInTheDocument()
    expect(screen.getByText('Server API bermasalah.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeInTheDocument()
    expect(screen.queryByText('Jumlah Pesanan')).not.toBeInTheDocument()
    expect(screen.queryByText(/Belum ada pesanan di/)).not.toBeInTheDocument()
  })

  it('otomatis memilih bulan terbaru yang punya pesanan jika bulan berjalan kosong', async () => {
    const populatedNovember: MonthlyRecapResult = {
      recap: {
        from: '2026-11',
        to: '2026-11',
        items: [
          {
            month: '2026-11',
            orders: 1,
            portions: 50,
            nominal: '1500000',
            by_meal_period: { pagi: 0, siang: 50, malam: 0 },
            by_serving_style: {
              prasmanan: 0,
              nasi_kotak: 0,
              lainnya: 0,
              tidak_disebutkan: 50,
            },
          },
        ],
        summary: { orders: 1, portions: 50, nominal: '1500000' },
      },
      ordersByMonth: {},
      breakdownByMonth: {
        '2026-11': {
          byChannel: { whatsapp: 0, tiktok: 0, langsung: 0, lainnya: 0, tidak_disebutkan: 1 },
          orders: [
            {
              id: '42',
              event_label: 'Rapat Sekolah',
              delivery_address: 'Jl. Contoh 42',
              earliest_date: '2026-11-15',
              portion_count: 50,
              total_amount: '1500000',
              source_channel: null,
              service_count: 1,
            },
          ],
        },
      },
      availableMonths: ['2026-11'],
      truncated: false,
      maxAggregatedOrders: 5000,
    }

    vi.mocked(recapApi.getMonthlyRecap)
      .mockResolvedValueOnce(makeEmptyResult('2026-12', ['2026-11']))
      .mockResolvedValueOnce(populatedNovember)

    renderRecapPage()

    expect(await screen.findByText('Rapat Sekolah')).toBeInTheDocument()
    expect(screen.getAllByText('Sumber belum dicatat')).toHaveLength(2)
    expect(screen.getByText('Tidak disebutkan')).toBeInTheDocument()
    await waitFor(() =>
      expect(vi.mocked(recapApi.getMonthlyRecap)).toHaveBeenCalledWith({
        from: '2026-11',
        to: '2026-11',
      }),
    )
  })

  it('menampilkan state kosong bernilai 0 tanpa error ketika belum ada pesanan sama sekali', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeEmptyResult('2026-12', []))

    renderRecapPage()

    expect(await screen.findByText('Jumlah Pesanan')).toBeInTheDocument()
    expect(
      screen.getByText(/Belum ada pesanan di/, { selector: '[data-slot="empty-title"]' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Catat pesanan baru').closest('a')).toHaveAttribute(
      'href',
      '/orders/new',
    )
  })

  it('export panel disables spreadsheet on empty month', async () => {
    const current = getCurrentYearMonthJakarta()
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeEmptyResult(current, []))
    renderRecapPage()

    expect(await screen.findByText('Unduh Laporan')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^CSV/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Excel \(\.xlsx\)/ })).toBeDisabled()
    expect(
      screen.getByText('Belum ada pesanan di bulan ini untuk diekspor ke spreadsheet.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Lihat & Unduh PDF/ })).toHaveAttribute(
      'href',
      `/recap/report?month=${current}`,
    )
  })

  it('guides Excel users to the xlsx option', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeFilledRecapResult('2026-12'))
    renderRecapPage('/recap?month=2026-12')
    expect(
      await screen.findByText(/Pakai Microsoft Excel\? Pilih Excel \(\.xlsx\)/),
    ).toBeInTheDocument()
  })

  it('csv button triggers download', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeFilledRecapResult('2026-12'))
    renderRecapPage('/recap?month=2026-12')

    await userEvent.click(await screen.findByRole('button', { name: /^CSV/ }))
    expect(reportExport.downloadRecapCsv).toHaveBeenCalledWith(
      expect.objectContaining({ month: '2026-12', isEmpty: false }),
    )
  })

  it('excel button shows busy state and friendly error', async () => {
    let rejectExport: (error: Error) => void = () => {}
    vi.mocked(reportExport.downloadRecapXlsx).mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectExport = reject
        }),
    )
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeFilledRecapResult('2026-12'))
    renderRecapPage('/recap?month=2026-12')

    const excel = await screen.findByRole('button', { name: /Excel \(\.xlsx\)/ })
    await userEvent.click(excel)
    expect(screen.getByRole('button', { name: /Menyiapkan Excel/ })).toBeDisabled()
    rejectExport(new Error('worker gagal'))
    expect(
      await screen.findByText('File Excel gagal dibuat. Coba lagi atau gunakan CSV.'),
    ).toBeInTheDocument()
  })

  it('export disabled while loading', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockReturnValue(new Promise(() => {}))
    renderRecapPage('/recap?month=2026-12')
    expect(await screen.findByRole('button', { name: /^CSV/ })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /Lihat & Unduh PDF/ })).not.toBeInTheDocument()
  })

  it('reads month from query and skips auto-select', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeEmptyResult('2026-11', ['2026-12']))
    renderRecapPage('/recap?month=2026-11')

    expect(await screen.findByText('Unduh Laporan')).toBeInTheDocument()
    expect(recapApi.getMonthlyRecap).toHaveBeenCalledTimes(1)
    expect(recapApi.getMonthlyRecap).toHaveBeenCalledWith({ from: '2026-11', to: '2026-11' })
  })

  it('shows contextual guide link', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeFilledRecapResult('2026-12'))
    renderRecapPage('/recap?month=2026-12')
    expect(
      (await screen.findAllByRole('link', { name: 'Panduan halaman ini' }))[0],
    ).toHaveAttribute('href', '/guide?tab=rekap')
  })
})
