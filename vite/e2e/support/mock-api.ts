import type { Page, Route } from '@playwright/test'

export const API_URL = 'http://127.0.0.1:4010'

export const testUser = { id: 'u1', full_name: 'Budi Santoso', email: 'budi@example.com' }

export const testSession = {
  user: testUser,
  token_type: 'Bearer',
  session_type: 'cookie',
  expires_at: '2099-01-01T00:00:00.000Z',
}

const emptyPage = { items: [], pagination: { page: 1, limit: 10, total: 0, total_pages: 0 } }

function ok(data: unknown) {
  return { success: true, data }
}

function fail(code: string, message: string) {
  return { success: false, error: { code, message } }
}

interface MockApiOptions {
  /** Mulai dalam keadaan sudah login. */
  authenticated?: boolean
  /** Kalau diisi, POST /auth/signin ditolak dengan 401 + pesan ini. */
  signInError?: string
}

/**
 * API palsu dengan state login sederhana. Request lintas-origin dengan credentials
 * butuh header CORS eksplisit, makanya preflight OPTIONS juga dijawab di sini.
 */
export async function mockApi(page: Page, options: MockApiOptions = {}) {
  let authenticated = options.authenticated ?? false

  await page.route(`${API_URL}/**`, async (route: Route) => {
    const request = route.request()
    const origin = request.headers().origin ?? '*'
    const cors = {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, accept',
      'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    }

    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: cors })
    }

    const { pathname } = new URL(request.url())
    const json = (status: number, body: unknown) =>
      route.fulfill({
        status,
        headers: cors,
        contentType: 'application/json',
        body: JSON.stringify(body),
      })

    switch (`${request.method()} ${pathname}`) {
      case 'GET /auth/me':
        return authenticated
          ? json(200, ok(testSession))
          : json(401, fail('UNAUTHORIZED', 'Belum masuk.'))

      case 'POST /auth/signin':
        if (options.signInError) {
          return json(401, fail('INVALID_CREDENTIALS', options.signInError))
        }
        authenticated = true
        return json(200, ok(testSession))

      case 'POST /auth/logout':
        authenticated = false
        return json(200, ok({ logged_out: true }))

      case 'GET /orders':
        return json(200, ok(emptyPage))

      case 'GET /users':
        return json(200, ok(emptyPage))

      default:
        return json(404, fail('NOT_FOUND', `Mock belum ada untuk ${request.method()} ${pathname}`))
    }
  })
}
