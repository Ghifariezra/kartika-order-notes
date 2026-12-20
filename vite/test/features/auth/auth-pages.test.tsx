import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth/auth.store'
import { SignInPage, SignUpPage } from '@/features/auth/auth-pages'

const initialState = useAuthStore.getState()

function renderSignIn(entry: string | { pathname: string; state: unknown } = '/auth/sign-in') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<SignInPage />} path="/auth/sign-in" />
        <Route element={<p>Halaman orders</p>} path="/orders" />
        <Route element={<p>Halaman users</p>} path="/users" />
        <Route element={<p>Form sign-up</p>} path="/auth/sign-up" />
      </Routes>
    </MemoryRouter>,
  )
}

function renderSignUp() {
  return render(
    <MemoryRouter initialEntries={['/auth/sign-up']}>
      <Routes>
        <Route element={<SignUpPage />} path="/auth/sign-up" />
        <Route element={<p>Halaman orders</p>} path="/orders" />
      </Routes>
    </MemoryRouter>,
  )
}

/** Submit langsung lewat event supaya validasi HTML5 (minLength dll) tidak ikut menghalangi. */
function submitFormOf(button: HTMLElement) {
  const form = button.closest('form')
  if (!form) throw new Error('Form tidak ditemukan')
  fireEvent.submit(form)
}

beforeEach(() => {
  useAuthStore.setState(initialState, true)
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('SignInPage', () => {
  it('toggles password visibility', async () => {
    renderSignIn()
    const input = screen.getByLabelText('Kata sandi')
    expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Tampilkan sandi' }))
    expect(input).toHaveAttribute('type', 'text')
    await userEvent.click(screen.getByRole('button', { name: 'Sembunyikan sandi' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('shows plain-language heading', () => {
    renderSignIn()
    expect(screen.getByRole('heading', { name: 'Masuk ke aplikasi' })).toBeInTheDocument()
  })

  it('submit memanggil signIn dengan email ter-trim lalu pindah ke /orders', async () => {
    const signIn = vi.fn().mockResolvedValue(undefined)
    useAuthStore.setState({ signIn })
    renderSignIn()

    await userEvent.type(screen.getByLabelText('Email'), '  budi@example.com  ')
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'password-panjang-123')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    expect(signIn).toHaveBeenCalledWith({
      email: 'budi@example.com',
      password: 'password-panjang-123',
    })
    expect(await screen.findByText('Halaman orders')).toBeInTheDocument()
  })

  it('kembali ke halaman asal (state.from) setelah login', async () => {
    useAuthStore.setState({ signIn: vi.fn().mockResolvedValue(undefined) })
    renderSignIn({ pathname: '/auth/sign-in', state: { from: '/users' } })

    await userEvent.type(screen.getByLabelText('Email'), 'budi@example.com')
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'password-panjang-123')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    expect(await screen.findByText('Halaman users')).toBeInTheDocument()
  })

  it('menolak redirect ke tujuan eksternal (open redirect) dan jatuh ke /orders', async () => {
    useAuthStore.setState({ signIn: vi.fn().mockResolvedValue(undefined) })
    renderSignIn({ pathname: '/auth/sign-in', state: { from: 'https://evil.example' } })

    await userEvent.type(screen.getByLabelText('Email'), 'budi@example.com')
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'password-panjang-123')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    expect(await screen.findByText('Halaman orders')).toBeInTheDocument()
  })

  it('menampilkan pesan error kalau signIn gagal dan tetap di halaman', async () => {
    useAuthStore.setState({
      signIn: vi.fn().mockRejectedValue(new Error('Email atau kata sandi salah.')),
    })
    renderSignIn()

    await userEvent.type(screen.getByLabelText('Email'), 'budi@example.com')
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'salah-salah-salah')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    expect(await screen.findByText('Email atau kata sandi salah.')).toBeInTheDocument()
    expect(screen.queryByText('Halaman orders')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeEnabled()
  })

  it('tombol disabled dan berlabel "Memproses..." selama request berjalan', async () => {
    let finish!: () => void
    useAuthStore.setState({
      signIn: vi.fn().mockReturnValue(
        new Promise<void>((resolve) => {
          finish = resolve
        }),
      ),
    })
    renderSignIn()

    await userEvent.type(screen.getByLabelText('Email'), 'budi@example.com')
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'password-panjang-123')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    expect(screen.getByRole('button', { name: 'Memproses...' })).toBeDisabled()

    finish()
    await waitFor(() => expect(screen.getByText('Halaman orders')).toBeInTheDocument())
  })

  it('link ke halaman daftar', async () => {
    renderSignIn()

    await userEvent.click(screen.getByRole('link', { name: 'Daftar sekarang' }))

    expect(await screen.findByText('Form sign-up')).toBeInTheDocument()
  })

  it('tidak menampilkan error timeout init (/auth/me) sebelum user submit', () => {
    useAuthStore.setState({
      status: 'error',
      error: 'Permintaan ke API melewati batas waktu. Coba lagi.',
      errorSource: 'init',
    })
    renderSignIn()

    expect(
      screen.queryByText('Permintaan ke API melewati batas waktu. Coba lagi.'),
    ).not.toBeInTheDocument()
  })

  it('tetap menampilkan notice sesi berakhir di dalam StrictMode', () => {
    useAuthStore.setState({
      status: 'unauthenticated',
      error: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
      errorSource: 'expired',
    })
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/auth/sign-in']}>
          <Routes>
            <Route element={<SignInPage />} path="/auth/sign-in" />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    )

    expect(screen.getByText('Sesi Anda telah berakhir. Silakan masuk kembali.')).toBeInTheDocument()
  })

  it('menjaga notice sesi berakhir saat autofill (onChange) dan menghapusnya saat submit', async () => {
    const clearError = vi.fn(() => useAuthStore.setState({ error: null, errorSource: null }))
    const signIn = vi.fn().mockRejectedValue(new Error('Email atau kata sandi salah.'))
    useAuthStore.setState({
      status: 'unauthenticated',
      error: 'Sesi telah berakhir. Silakan masuk kembali.',
      errorSource: 'expired',
      clearError,
      signIn,
    })
    renderSignIn()

    expect(screen.getByText('Sesi telah berakhir. Silakan masuk kembali.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'budi@example.com' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), {
      target: { value: 'password-panjang-123' },
    })

    expect(screen.getByText('Sesi telah berakhir. Silakan masuk kembali.')).toBeInTheDocument()
    expect(clearError).not.toHaveBeenCalled()

    submitFormOf(screen.getByRole('button', { name: 'Masuk' }))

    await waitFor(() => expect(clearError).toHaveBeenCalledOnce())
    expect(
      screen.queryByText('Sesi telah berakhir. Silakan masuk kembali.'),
    ).not.toBeInTheDocument()
    expect(await screen.findByText('Email atau kata sandi salah.')).toBeInTheDocument()
  })

  it('menampilkan keterangan server sedang menyala jika login lambat (> 3 detik)', async () => {
    vi.useFakeTimers()
    let finish!: () => void
    useAuthStore.setState({
      signIn: vi.fn().mockReturnValue(
        new Promise<void>((resolve) => {
          finish = resolve
        }),
      ),
    })
    renderSignIn()

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'budi@example.com' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), {
      target: { value: 'password-panjang-123' },
    })
    submitFormOf(screen.getByRole('button', { name: 'Masuk' }))

    expect(screen.queryByText('Server sedang menyala, mohon tunggu...')).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3000)
    })

    expect(screen.getByText('Server sedang menyala, mohon tunggu...')).toBeInTheDocument()

    await act(async () => {
      finish()
    })

    expect(screen.queryByText('Server sedang menyala, mohon tunggu...')).not.toBeInTheDocument()
  })
})

describe('SignUpPage', () => {
  async function fill(password: string, confirm: string) {
    await userEvent.type(screen.getByLabelText('Nama lengkap'), '  Budi Santoso ')
    await userEvent.type(screen.getByLabelText('Email'), 'budi@example.com')
    await userEvent.type(screen.getByLabelText('Kata sandi'), password)
    await userEvent.type(screen.getByLabelText('Konfirmasi kata sandi'), confirm)
  }

  it('menolak kata sandi < 12 karakter tanpa memanggil signUp', async () => {
    const signUp = vi.fn()
    useAuthStore.setState({ signUp })
    renderSignUp()

    await fill('pendek', 'pendek')
    submitFormOf(screen.getByRole('button', { name: 'Daftar' }))

    expect(await screen.findByText('Kata sandi minimal 12 karakter.')).toBeInTheDocument()
    expect(signUp).not.toHaveBeenCalled()
  })

  it('menolak konfirmasi yang tidak sama', async () => {
    const signUp = vi.fn()
    useAuthStore.setState({ signUp })
    renderSignUp()

    await fill('password-panjang-123', 'password-panjang-456')
    submitFormOf(screen.getByRole('button', { name: 'Daftar' }))

    expect(await screen.findByText('Konfirmasi kata sandi tidak sama.')).toBeInTheDocument()
    expect(signUp).not.toHaveBeenCalled()
  })

  it('sukses: signUp dipanggil dengan nama/email ter-trim lalu ke /orders', async () => {
    const signUp = vi.fn().mockResolvedValue(undefined)
    useAuthStore.setState({ signUp })
    renderSignUp()

    await fill('password-panjang-123', 'password-panjang-123')
    submitFormOf(screen.getByRole('button', { name: 'Daftar' }))

    expect(await screen.findByText('Halaman orders')).toBeInTheDocument()
    expect(signUp).toHaveBeenCalledWith({
      full_name: 'Budi Santoso',
      email: 'budi@example.com',
      password: 'password-panjang-123',
    })
  })

  it('menampilkan error dari server', async () => {
    useAuthStore.setState({
      signUp: vi.fn().mockRejectedValue(new Error('Email sudah terdaftar.')),
    })
    renderSignUp()

    await fill('password-panjang-123', 'password-panjang-123')
    submitFormOf(screen.getByRole('button', { name: 'Daftar' }))

    expect(await screen.findByText('Email sudah terdaftar.')).toBeInTheDocument()
  })

  it('tidak membocorkan error login sebelumnya (errorSource=submit) ke halaman daftar', () => {
    useAuthStore.setState({
      error: 'Email atau password salah',
      errorSource: 'submit',
    })
    renderSignUp()

    expect(screen.queryByText('Email atau password salah')).not.toBeInTheDocument()
    expect(useAuthStore.getState().error).toBeNull()
    expect(useAuthStore.getState().errorSource).toBeNull()
  })

  it('menampilkan keterangan server sedang menyala jika pendaftaran lambat (> 3 detik)', async () => {
    vi.useFakeTimers()
    let finish!: () => void
    useAuthStore.setState({
      signUp: vi.fn().mockReturnValue(
        new Promise<void>((resolve) => {
          finish = resolve
        }),
      ),
    })
    renderSignUp()

    fireEvent.change(screen.getByLabelText('Nama lengkap'), { target: { value: 'Budi Santoso' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'budi@example.com' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), {
      target: { value: 'password-panjang-123' },
    })
    fireEvent.change(screen.getByLabelText('Konfirmasi kata sandi'), {
      target: { value: 'password-panjang-123' },
    })
    submitFormOf(screen.getByRole('button', { name: 'Daftar' }))

    expect(screen.queryByText('Server sedang menyala, mohon tunggu...')).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3000)
    })

    expect(screen.getByText('Server sedang menyala, mohon tunggu...')).toBeInTheDocument()

    await act(async () => {
      finish()
    })

    expect(screen.queryByText('Server sedang menyala, mohon tunggu...')).not.toBeInTheDocument()
  })
})
