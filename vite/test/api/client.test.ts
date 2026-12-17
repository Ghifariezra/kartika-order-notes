import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  API_BASE_URL,
  ApiRequestError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiRequest,
  setUnauthorizedHandler,
  withQuery,
} from '@/api/client'
import { callAt, errorResponse, mockFetch, okResponse } from '../helpers/http'

// __API_BASE_URL__ adalah konstanta compile-time (define di vite config).
// Kalau vitest belum membacanya, tambahkan `define` yang sama di vitest config.

describe('withQuery', () => {
  it('mengembalikan path apa adanya tanpa query', () => {
    expect(withQuery('/orders')).toBe('/orders')
    expect(withQuery('/orders', {})).toBe('/orders')
  })

  it('melewati nilai undefined dan null', () => {
    expect(withQuery('/orders', { q: undefined, page: null, limit: 10 })).toBe('/orders?limit=10')
  })

  it('mempertahankan boolean false dan angka 0', () => {
    expect(withQuery('/users', { is_active: false, page: 0 })).toBe('/users?is_active=false&page=0')
  })

  it('memakai & kalau path sudah punya query string', () => {
    expect(withQuery('/orders?a=1', { b: 2 })).toBe('/orders?a=1&b=2')
  })

  it('meng-encode karakter spesial', () => {
    expect(withQuery('/orders', { q: 'nasi kotak & lauk' })).toBe('/orders?q=nasi+kotak+%26+lauk')
  })
})

describe('API_BASE_URL', () => {
  it('tidak diakhiri slash', () => {
    expect(API_BASE_URL.endsWith('/')).toBe(false)
  })
})

describe('apiRequest', () => {
  let fetchMock: ReturnType<typeof mockFetch>

  beforeEach(() => {
    fetchMock = mockFetch()
  })

  afterEach(() => {
    setUnauthorizedHandler(null)
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('unwrap envelope sukses dan mengembalikan data', async () => {
    fetchMock.mockResolvedValue(okResponse({ hello: 'world' }))

    await expect(apiRequest('/ping')).resolves.toEqual({ hello: 'world' })
  })

  it('menambah leading slash, header Accept, dan credentials include', async () => {
    fetchMock.mockResolvedValue(okResponse({}))

    await apiRequest('ping')

    const { url, init, headers } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/ping`)
    expect(headers.get('Accept')).toBe('application/json')
    expect(init.credentials).toBe('include')
  })

  it('set Content-Type JSON hanya kalau ada body', async () => {
    fetchMock.mockImplementation(async () => okResponse({}))

    await apiRequest('/a')
    await apiRequest('/b', { method: 'POST', body: '{}' })

    expect(callAt(fetchMock, 0).headers.has('Content-Type')).toBe(false)
    expect(callAt(fetchMock, 1).headers.get('Content-Type')).toBe('application/json')
  })

  it('tidak menimpa Content-Type yang sudah diset caller', async () => {
    fetchMock.mockResolvedValue(okResponse({}))

    await apiRequest('/a', { method: 'POST', body: 'x', headers: { 'Content-Type': 'text/plain' } })

    expect(callAt(fetchMock).headers.get('Content-Type')).toBe('text/plain')
  })

  it('melempar ApiRequestError lengkap dari envelope error', async () => {
    fetchMock.mockResolvedValue(
      errorResponse(422, 'VALIDATION_ERROR', 'Data tidak valid.', [
        { field: 'email', message: 'wajib diisi' },
      ]),
    )

    const error = await apiRequest('/x').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiRequestError)
    expect(error).toMatchObject({
      name: 'ApiRequestError',
      statusCode: 422,
      code: 'VALIDATION_ERROR',
      message: 'Data tidak valid.',
      details: [{ field: 'email', message: 'wajib diisi' }],
    })
  })

  it('fallback HTTP_ERROR kalau body error bukan envelope', async () => {
    fetchMock.mockResolvedValue(new Response('<html>boom</html>', { status: 502 }))

    await expect(apiRequest('/x')).rejects.toMatchObject({
      statusCode: 502,
      code: 'HTTP_ERROR',
      details: [],
    })
  })

  it('INVALID_RESPONSE kalau 200 tapi bukan envelope sukses', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ foo: 'bar' }), { status: 200 }))

    await expect(apiRequest('/x')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('INVALID_RESPONSE kalau body 200 bukan JSON', async () => {
    fetchMock.mockResolvedValue(new Response('nope', { status: 200 }))

    await expect(apiRequest('/x')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('NETWORK_ERROR kalau fetch gagal', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(apiRequest('/x')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      statusCode: 0,
      message: expect.stringContaining('Failed to fetch'),
    })
  })

  it('REQUEST_TIMEOUT kalau melewati batas waktu', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
    )

    const assertion = expect(apiRequest('/slow', {}, 100)).rejects.toMatchObject({
      code: 'REQUEST_TIMEOUT',
    })
    await vi.advanceTimersByTimeAsync(100)

    await assertion
  })

  describe('401 handling', () => {
    it('memanggil unauthorized handler kalau requiresAuth', async () => {
      const handler = vi.fn()
      setUnauthorizedHandler(handler)
      fetchMock.mockResolvedValue(errorResponse(401, 'UNAUTHORIZED', 'Belum masuk.'))

      await expect(apiRequest('/me', { requiresAuth: true })).rejects.toMatchObject({
        statusCode: 401,
      })
      expect(handler).toHaveBeenCalledOnce()
    })

    it('TIDAK memanggil handler kalau requiresAuth false (mis. salah password)', async () => {
      const handler = vi.fn()
      setUnauthorizedHandler(handler)
      fetchMock.mockResolvedValue(errorResponse(401, 'INVALID_CREDENTIALS', 'Salah.'))

      await expect(apiRequest('/auth/signin')).rejects.toBeInstanceOf(ApiRequestError)
      expect(handler).not.toHaveBeenCalled()
    })
  })

  describe('shortcut', () => {
    beforeEach(() => {
      fetchMock.mockImplementation(async () => okResponse({}))
    })

    it('apiGet menyusun query string', async () => {
      await apiGet('/orders', { page: 2 })
      expect(callAt(fetchMock).url).toBe(`${API_BASE_URL}/orders?page=2`)
    })

    it('apiPost / apiPatch / apiDelete memakai method dan body yang benar', async () => {
      await apiPost('/a', { x: 1 })
      await apiPatch('/b', { y: 2 })
      await apiDelete('/c')

      expect(callAt(fetchMock, 0).init).toMatchObject({ method: 'POST', body: '{"x":1}' })
      expect(callAt(fetchMock, 1).init).toMatchObject({ method: 'PATCH', body: '{"y":2}' })
      expect(callAt(fetchMock, 2).init).toMatchObject({ method: 'DELETE' })
    })
  })
})
