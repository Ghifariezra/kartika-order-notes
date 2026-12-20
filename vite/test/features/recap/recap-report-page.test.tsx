import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as recapApi from '@/api/recap'
import { RecapReportPage } from '@/features/recap/report/recap-report-page'
import { getCurrentYearMonthJakarta } from '@/lib/recap-calculator'
import { makeEmptyRecapResult, makeFilledRecapResult } from '../../helpers/recap'

vi.mock('@/api/recap', async () => {
  const actual = await vi.importActual<typeof import('@/api/recap')>('@/api/recap')
  return { ...actual, getMonthlyRecap: vi.fn() }
})

function renderReport(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<RecapReportPage />} path="/recap/report" />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  document.title = 'Kartika'
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('RecapReportPage', () => {
  it('renders report header and kpi', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeFilledRecapResult('2026-12'))
    renderReport('/recap/report?month=2026-12')

    expect(await screen.findByText('Laporan Rekap Pesanan Bulanan')).toBeInTheDocument()
    expect(screen.getAllByText('Masakan Kartika').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Desember 2026/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Rp 1.500.000').length).toBeGreaterThan(0)
    expect(screen.getByRole('cell', { name: /Uji Live Production QA/ })).toBeInTheDocument()
    expect(recapApi.getMonthlyRecap).toHaveBeenCalledWith({ from: '2026-12', to: '2026-12' })
  })

  it('empty month shows zero report', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeEmptyRecapResult('2026-10'))
    renderReport('/recap/report?month=2026-10')

    expect(await screen.findByText('Tidak ada pesanan pada bulan ini.')).toBeInTheDocument()
    expect(screen.getAllByText('Rp 0').length).toBeGreaterThan(0)
  })

  it('invalid month falls back to current month', async () => {
    const current = getCurrentYearMonthJakarta()
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeEmptyRecapResult(current))
    renderReport('/recap/report?month=abc')
    await waitFor(() =>
      expect(recapApi.getMonthlyRecap).toHaveBeenCalledWith({ from: current, to: current }),
    )
  })

  it('print button calls window.print', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeFilledRecapResult('2026-12'))
    renderReport('/recap/report?month=2026-12')

    await userEvent.click(await screen.findByRole('button', { name: /Unduh \/ Cetak PDF/ }))
    expect(print).toHaveBeenCalled()
  })

  it('sets document title and restores it on unmount', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeFilledRecapResult('2026-12'))
    const { unmount } = renderReport('/recap/report?month=2026-12')
    await screen.findByText('Laporan Rekap Pesanan Bulanan')
    expect(document.title).toBe('Rekap Masakan Kartika - Desember 2026')
    unmount()
    expect(document.title).toBe('Kartika')
  })

  it('error state offers retry and back link', async () => {
    vi.mocked(recapApi.getMonthlyRecap).mockRejectedValueOnce(new Error('Server bermasalah.'))
    renderReport('/recap/report?month=2026-12')

    expect(await screen.findByText('Server bermasalah.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Kembali ke Rekap/ })).toHaveAttribute(
      'href',
      '/recap?month=2026-12',
    )
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(makeFilledRecapResult('2026-12'))
    await userEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
    expect(await screen.findByText('Laporan Rekap Pesanan Bulanan')).toBeInTheDocument()
  })

  it('uses server KPI portions in Total row even when order rows are truncated', async () => {
    const truncatedResult = makeFilledRecapResult('2026-12')
    truncatedResult.truncated = true
    truncatedResult.recap.items[0].portions = 500
    truncatedResult.recap.summary.portions = 500
    vi.mocked(recapApi.getMonthlyRecap).mockResolvedValue(truncatedResult)

    renderReport('/recap/report?month=2026-12')

    const totalRow = (await screen.findByRole('cell', { name: 'Total' })).closest('tr')
    expect(totalRow).not.toBeNull()
    expect(totalRow).toHaveTextContent('500')
    expect(totalRow).not.toHaveTextContent(/^Total50Rp/)
  })
})
