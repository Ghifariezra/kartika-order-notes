import '@testing-library/jest-dom/vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GuestOnlyRoute, ProtectedRoute } from '@/components/auth/protected-route'
import { useAuthStore } from '@/features/auth/auth.store'

const initialState = useAuthStore.getState()

function renderProtected(initialPath = '/orders') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route element={<p>Halaman orders</p>} path="/orders" />
        </Route>
        <Route element={<p>Halaman sign-in</p>} path="/auth/sign-in" />
      </Routes>
    </MemoryRouter>,
  )
}

function renderGuest(initialPath = '/auth/sign-in') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route element={<GuestOnlyRoute />}>
          <Route element={<p>Form sign-in</p>} path="/auth/sign-in" />
        </Route>
        <Route element={<p>Halaman orders</p>} path="/orders" />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  useAuthStore.setState(initialState, true)
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('ProtectedRoute', () => {
  it('menampilkan skeleton saat sesi sedang diperiksa', () => {
    useAuthStore.setState({ status: 'loading' })

    renderProtected()

    expect(screen.getByRole('status', { name: 'Memeriksa sesi' })).toBeInTheDocument()
    expect(screen.queryByText('Halaman orders')).not.toBeInTheDocument()
  })

  it('menampilkan keterangan server sedang menyala setelah loading > 3 detik', () => {
    vi.useFakeTimers()
    useAuthStore.setState({ status: 'loading' })

    renderProtected()

    expect(screen.queryByText('Server sedang menyala, mohon tunggu...')).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3000)
    })

    expect(screen.getByText('Server sedang menyala, mohon tunggu...')).toBeInTheDocument()
  })

  it('render halaman anak kalau authenticated', () => {
    useAuthStore.setState({ status: 'authenticated' })

    renderProtected()

    expect(screen.getByText('Halaman orders')).toBeInTheDocument()
  })

  it('redirect ke sign-in kalau unauthenticated', () => {
    useAuthStore.setState({ status: 'unauthenticated' })

    renderProtected()

    expect(screen.getByText('Halaman sign-in')).toBeInTheDocument()
  })

  it('layar error: tampilkan pesan dan tombol coba lagi memanggil initialize', async () => {
    const initialize = vi.fn().mockResolvedValue(undefined)
    useAuthStore.setState({ status: 'error', error: 'Server mati', initialize })

    renderProtected()

    expect(screen.getByText('Server mati')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /coba lagi/i }))
    expect(initialize).toHaveBeenCalledOnce()
  })

  it('layar error memakai pesan default kalau error null', () => {
    useAuthStore.setState({ status: 'error', error: null })

    renderProtected()

    expect(screen.getByText('Periksa koneksi API lalu coba lagi.')).toBeInTheDocument()
  })
})

describe('GuestOnlyRoute', () => {
  it('menampilkan halaman tamu kalau unauthenticated', () => {
    useAuthStore.setState({ status: 'unauthenticated' })

    renderGuest()

    expect(screen.getByText('Form sign-in')).toBeInTheDocument()
  })

  it('melempar user yang sudah login ke /orders', () => {
    useAuthStore.setState({ status: 'authenticated' })

    renderGuest()

    expect(screen.getByText('Halaman orders')).toBeInTheDocument()
  })

  it('menampilkan skeleton saat loading', () => {
    useAuthStore.setState({ status: 'loading' })

    renderGuest()

    expect(screen.getByRole('status', { name: 'Memeriksa sesi' })).toBeInTheDocument()
  })
})
