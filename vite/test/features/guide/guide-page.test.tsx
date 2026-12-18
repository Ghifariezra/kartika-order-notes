import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { GuidePage } from '@/features/guide/guide-page'

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderGuide(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          element={
            <>
              <GuidePage />
              <LocationProbe />
            </>
          }
          path="/guide"
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('GuidePage', () => {
  it('opens ringkasan by default', () => {
    renderGuide('/guide')
    expect(screen.getByRole('tab', { name: 'Ringkasan' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { name: 'Alur Utama' })).toBeInTheDocument()
  })

  it('opens tab from query', () => {
    renderGuide('/guide?tab=rekap')
    expect(screen.getByRole('tab', { name: 'Rekap & Laporan' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('heading', { name: 'Unduh Laporan' })).toBeInTheDocument()
  })

  it('unknown tab falls back to ringkasan', () => {
    renderGuide('/guide?tab=zzz')
    expect(screen.getByRole('tab', { name: 'Ringkasan' })).toHaveAttribute('aria-selected', 'true')
  })

  it('switching tab updates query', async () => {
    renderGuide('/guide')
    await userEvent.click(screen.getByRole('tab', { name: 'Catat Chat' }))
    expect(screen.getByRole('heading', { name: 'Jika AI Gagal: Isi Manual' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/guide?tab=catat')
  })

  it('each tab links to its page', () => {
    renderGuide('/guide?tab=rekap')
    expect(screen.getByRole('link', { name: /Buka Rekap Bulanan/ })).toHaveAttribute(
      'href',
      '/recap',
    )
  })
})
