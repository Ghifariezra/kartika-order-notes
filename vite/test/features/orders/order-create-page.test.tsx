import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '@/api/client'
import * as parseChatApi from '@/api/parse-chat'
import { OrderCreatePage } from '@/features/orders/order-create-page'

vi.mock('@/api/parse-chat', async () => {
  const actual = await vi.importActual<typeof import('@/api/parse-chat')>('@/api/parse-chat')
  return { ...actual, parseOrderChat: vi.fn() }
})

function renderCreatePage(entry = '/orders/new') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <OrderCreatePage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  window.scrollTo = vi.fn() as never
})

describe('OrderCreatePage', () => {
  it('shows two-step indicator', () => {
    renderCreatePage()
    const steps = screen.getByRole('list', { name: 'Langkah pencatatan' })
    expect(steps).toHaveTextContent('Tempel Chat')
    expect(steps).toHaveTextContent('Periksa & Simpan')
    expect(screen.getByText('Tempel Chat').closest('li')).toHaveAttribute('aria-current', 'step')
  })

  it('shows contextual guide link', () => {
    renderCreatePage()
    expect(screen.getAllByRole('link', { name: 'Panduan halaman ini' })[0]).toHaveAttribute(
      'href',
      '/guide?tab=catat',
    )
  })

  it('manual fallback still available when AI fails', async () => {
    vi.mocked(parseChatApi.parseOrderChat).mockRejectedValue(
      new ApiRequestError('Layanan AI sedang dimatikan.', 503, 'AI_SERVICE_UNAVAILABLE'),
    )
    renderCreatePage()

    await userEvent.type(
      screen.getByLabelText('Teks chat pesanan'),
      'Pesan 50 porsi nasi kotak tanggal 20 Desember siang',
    )
    await userEvent.click(screen.getByRole('button', { name: /Baca Chat dengan AI/ }))

    expect(await screen.findByText('Layanan AI sedang tidak tersedia')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Isi Formulir Secara Manual' }))

    expect(screen.getByRole('button', { name: 'Simpan Pesanan' })).toBeInTheDocument()
    expect(screen.getByText('Periksa & Simpan').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    )
  })

  it('does not show developer jargon to owners', () => {
    renderCreatePage('/orders/new?mode=manual')
    expect(screen.queryByText(/API Asli/)).not.toBeInTheDocument()
    expect(screen.queryByText(/POST \/api/)).not.toBeInTheDocument()
  })
})
