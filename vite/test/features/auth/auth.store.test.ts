import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthSession } from '@/api/auth'
import * as authApi from '@/api/auth'
import { ApiRequestError, apiRequest } from '@/api/client'
import { useAuthStore } from '@/features/auth/auth.store'
import { errorResponse, mockFetch } from '../../helpers/http'

vi.mock('@/api/auth')

const initialState = useAuthStore.getState()

const session: AuthSession = {
  user: { id: 'u1', full_name: 'Budi', email: 'budi@example.com' },
  token_type: 'Bearer',
  session_type: 'cookie',
  expires_at: '2026-12-31T00:00:00.000Z',
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuthStore.setState(initialState, true)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('initialize', () => {
  it('authenticated kalau /auth/me sukses', async () => {
    vi.mocked(authApi.getCurrentUser).mockResolvedValue(session)

    await useAuthStore.getState().initialize()

    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      user: session.user,
      expiresAt: session.expires_at,
      sessionType: 'cookie',
      error: null,
    })
  })

  it('unauthenticated (tanpa error) kalau 401', async () => {
    vi.mocked(authApi.getCurrentUser).mockRejectedValue(
      new ApiRequestError('Belum masuk.', 401, 'UNAUTHORIZED'),
    )

    await useAuthStore.getState().initialize()

    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      error: null,
    })
  })

  it('status error kalau API bermasalah (bukan 401)', async () => {
    vi.mocked(authApi.getCurrentUser).mockRejectedValue(
      new ApiRequestError('Tidak dapat terhubung ke API.', 0, 'NETWORK_ERROR'),
    )

    await useAuthStore.getState().initialize()

    expect(useAuthStore.getState()).toMatchObject({
      status: 'error',
      error: 'Tidak dapat terhubung ke API.',
    })
  })

  it('panggilan bersamaan di-dedupe jadi satu request', async () => {
    let resolve!: (value: AuthSession) => void
    vi.mocked(authApi.getCurrentUser).mockReturnValue(
      new Promise<AuthSession>((r) => {
        resolve = r
      }),
    )

    const first = useAuthStore.getState().initialize()
    const second = useAuthStore.getState().initialize()
    resolve(session)
    await Promise.all([first, second])

    expect(authApi.getCurrentUser).toHaveBeenCalledTimes(1)
  })

  it('bisa dipanggil lagi setelah selesai (retry dari layar error)', async () => {
    vi.mocked(authApi.getCurrentUser)
      .mockRejectedValueOnce(new ApiRequestError('down', 0, 'NETWORK_ERROR'))
      .mockResolvedValueOnce(session)

    await useAuthStore.getState().initialize()
    expect(useAuthStore.getState().status).toBe('error')

    await useAuthStore.getState().initialize()
    expect(useAuthStore.getState().status).toBe('authenticated')
  })
})

describe('signIn / signUp', () => {
  it('signIn sukses -> authenticated', async () => {
    vi.mocked(authApi.signIn).mockResolvedValue(session)

    await useAuthStore.getState().signIn({ email: 'budi@example.com', password: 'x' })

    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: session.user })
  })

  it('signIn gagal -> simpan pesan error dan lempar ulang', async () => {
    const failure = new ApiRequestError('Email atau kata sandi salah.', 401, 'INVALID_CREDENTIALS')
    vi.mocked(authApi.signIn).mockRejectedValue(failure)

    await expect(useAuthStore.getState().signIn({ email: 'a', password: 'b' })).rejects.toBe(
      failure,
    )

    expect(useAuthStore.getState().error).toBe('Email atau kata sandi salah.')
    expect(useAuthStore.getState().status).not.toBe('authenticated')
  })

  it('signUp sukses -> authenticated', async () => {
    vi.mocked(authApi.signUp).mockResolvedValue(session)

    await useAuthStore
      .getState()
      .signUp({ full_name: 'Budi', email: 'budi@example.com', password: 'secret-password' })

    expect(useAuthStore.getState().status).toBe('authenticated')
  })

  it('signUp gagal -> simpan error dan lempar ulang', async () => {
    vi.mocked(authApi.signUp).mockRejectedValue(new Error('Email sudah terdaftar.'))

    await expect(
      useAuthStore
        .getState()
        .signUp({ full_name: 'B', email: 'b@b.com', password: 'secret-password' }),
    ).rejects.toThrow('Email sudah terdaftar.')

    expect(useAuthStore.getState().error).toBe('Email sudah terdaftar.')
  })
})

describe('signOut', () => {
  beforeEach(() => {
    useAuthStore.setState({
      status: 'authenticated',
      user: session.user,
      expiresAt: session.expires_at,
      sessionType: 'cookie',
    })
  })

  it('sukses -> unauthenticated dan sesi dibersihkan', async () => {
    vi.mocked(authApi.signOut).mockResolvedValue({ logged_out: true })

    await useAuthStore.getState().signOut()

    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      expiresAt: null,
      sessionType: null,
    })
  })

  it('401 saat logout tetap dianggap logout', async () => {
    vi.mocked(authApi.signOut).mockRejectedValue(new ApiRequestError('x', 401, 'UNAUTHORIZED'))

    await expect(useAuthStore.getState().signOut()).resolves.toBeUndefined()

    expect(useAuthStore.getState().status).toBe('unauthenticated')
  })

  it('error lain -> sesi dipertahankan, error disimpan, dilempar ulang', async () => {
    vi.mocked(authApi.signOut).mockRejectedValue(new ApiRequestError('down', 500, 'HTTP_ERROR'))

    await expect(useAuthStore.getState().signOut()).rejects.toBeInstanceOf(ApiRequestError)

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().error).toBe('down')
  })
})

describe('unauthorized handler (integrasi dengan apiRequest)', () => {
  it('401 pada request requiresAuth langsung mengeluarkan user', async () => {
    useAuthStore.setState({ status: 'authenticated', user: session.user })
    mockFetch().mockResolvedValue(errorResponse(401, 'UNAUTHORIZED', 'Token kedaluwarsa.'))

    await expect(apiRequest('/orders', { requiresAuth: true })).rejects.toBeInstanceOf(
      ApiRequestError,
    )

    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      error: 'Sesi telah berakhir. Silakan masuk kembali.',
    })
  })
})
