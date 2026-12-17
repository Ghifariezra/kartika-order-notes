import type { Page, Route } from '@playwright/test'
import type { CateringOrder } from '../../src/api/orders'

export const API_URL = 'http://127.0.0.1:4010'

export const testUser = { id: 'u1', full_name: 'Budi Santoso', email: 'budi@example.com' }

export const testSession = {
  user: testUser,
  token_type: 'Bearer',
  session_type: 'cookie',
  expires_at: '2099-01-01T00:00:00.000Z',
}

const emptyPage = { items: [], pagination: { page: 1, limit: 20, total: 0, total_pages: 0 } }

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
  /** Daftar pesanan dummy untuk mock GET /orders dan GET /orders/:orderId. */
  orders?: CateringOrder[]
}

function filterOrders(
  orders: readonly CateringOrder[],
  searchParams: URLSearchParams,
): CateringOrder[] {
  const q = searchParams.get('q')?.trim().toLowerCase() ?? ''
  const sourceChannel = searchParams.get('source_channel') ?? ''
  const dateFrom = searchParams.get('date_from') ?? ''
  const dateTo = searchParams.get('date_to') ?? ''

  return orders.filter((order) => {
    if (sourceChannel && order.source_channel !== sourceChannel) {
      return false
    }
    if (q) {
      const inHeader =
        (order.event_label ?? '').toLowerCase().includes(q) ||
        order.delivery_address.toLowerCase().includes(q)
      const inMenus = order.services.some((service) =>
        service.menu_items.some((item) => item.item_name.toLowerCase().includes(q)),
      )
      if (!inHeader && !inMenus) {
        return false
      }
    }
    if (dateFrom || dateTo) {
      const matchesDate = order.services.some((service) => {
        if (dateFrom && service.service_date < dateFrom) return false
        if (dateTo && service.service_date > dateTo) return false
        return true
      })
      if (!matchesDate) {
        return false
      }
    }
    return true
  })
}

/**
 * API palsu dengan state login sederhana. Request lintas-origin dengan credentials
 * butuh header CORS eksplisit, makanya preflight OPTIONS juga dijawab di sini.
 */
export async function mockApi(page: Page, options: MockApiOptions = {}) {
  let authenticated = options.authenticated ?? false
  const orders = options.orders ?? []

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

    const parsedUrl = new URL(request.url())
    const { pathname, searchParams } = parsedUrl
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

      case 'GET /orders': {
        const filtered = filterOrders(orders, searchParams)
        const pageNum = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)
        const limit = Math.max(1, Number(searchParams.get('limit') ?? '20') || 20)
        const total = filtered.length
        const totalPages = total > 0 ? Math.ceil(total / limit) : 0
        const items = filtered.slice((pageNum - 1) * limit, pageNum * limit)
        return json(
          200,
          ok({ items, pagination: { page: pageNum, limit, total, total_pages: totalPages } }),
        )
      }

      case 'GET /users':
        return json(200, ok(emptyPage))

      default: {
        const orderMatch = /^\/orders\/([^/]+)$/.exec(pathname)
        if (request.method() === 'GET' && orderMatch) {
          const orderId = decodeURIComponent(orderMatch[1])
          const found = orders.find((item) => item.id === orderId)
          return found
            ? json(200, ok(found))
            : json(404, fail('ORDER_NOT_FOUND', 'Pesanan tidak ditemukan.'))
        }
        return json(404, fail('NOT_FOUND', `Mock belum ada untuk ${request.method()} ${pathname}`))
      }
    }
  })
}
