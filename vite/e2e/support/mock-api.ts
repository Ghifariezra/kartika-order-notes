import type { Page, Route } from '@playwright/test'
import type { CateringOrder } from '../../src/api/orders'
import type { ParseChatResult } from '../../src/api/parse-chat'
import { buildMonthlyRecapFromOrders } from '../../src/lib/recap-calculator'

export const API_URL = 'http://127.0.0.1:4010'

export const testUser = { id: 'u1', full_name: 'Budi Santoso', email: 'budi@example.com' }

export const testSession = {
  user: testUser,
  token_type: 'Bearer',
  session_type: 'cookie',
  expires_at: '2099-01-01T00:00:00.000Z',
}

const emptyPage = { items: [], pagination: { page: 1, limit: 20, total: 0, total_pages: 0 } }

const defaultParseResult: ParseChatResult = {
  outcome: 'parsed',
  uncertain_fields: ['delivery_address'],
  warnings: ['Alamat pengiriman belum disebutkan di chat.'],
  draft: {
    event_label: 'Rapat Guru',
    source_channel: 'whatsapp',
    delivery_address: null,
    total_amount: 1_250_000,
    notes: null,
    services: [
      {
        service_date: '2026-12-20',
        meal_period: 'siang',
        ready_time: '12:00',
        portion_count: 50,
        serving_style: 'nasi_kotak',
        package_name: 'Paket A',
        unit_price: 25_000,
        service_amount: 1_250_000,
        notes: null,
        menu_items: [
          {
            item_name: 'Nasi putih',
            quantity: null,
            quantity_unit: null,
            sort_order: 1,
            notes: null,
          },
          {
            item_name: 'Ayam bakar',
            quantity: null,
            quantity_unit: null,
            sort_order: 2,
            notes: null,
          },
        ],
      },
    ],
  },
}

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
  /** Handler opsional untuk POST /orders/parse-chat. */
  parseChatHandler?: (body: unknown) => { status: number; body: unknown }
  /** ID pesanan hasil mock POST /orders. */
  createdOrderId?: string
  /** Default true: tandai tutorial onboarding sudah selesai agar overlay tidak menutupi tes lama. */
  onboardingDone?: boolean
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

  if (options.onboardingDone ?? true) {
    await page.addInitScript((userId) => {
      window.localStorage.setItem(`kartika:onboarding:v1:${userId}`, 'completed')
    }, testUser.id)
  }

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

      case 'GET /orders/recap': {
        const from = searchParams.get('from') ?? ''
        const to = searchParams.get('to') ?? from
        return json(200, ok(buildMonthlyRecapFromOrders(orders, from, to).recap))
      }

      case 'POST /orders/parse-chat': {
        if (options.parseChatHandler) {
          const parsedBody = request.postDataJSON()
          const result = options.parseChatHandler(parsedBody)
          return json(result.status, result.body)
        }
        return json(200, ok(defaultParseResult))
      }

      case 'POST /orders': {
        const body = (request.postDataJSON() ?? {}) as Record<string, unknown>
        const services = Array.isArray(body.services) ? body.services : []
        const orderId = options.createdOrderId ?? '201'
        const nowIso = '2026-12-18T03:00:00.000Z'
        return json(
          201,
          ok({
            id: orderId,
            user_id: testUser.id,
            event_label: body.event_label ?? null,
            source_channel: body.source_channel ?? null,
            delivery_address: body.delivery_address ?? '',
            total_amount: typeof body.total_amount === 'number' ? String(body.total_amount) : null,
            notes: body.notes ?? null,
            created_at: nowIso,
            updated_at: nowIso,
            services: services.map((svc, idx) => {
              const s = svc as Record<string, unknown>
              const items = Array.isArray(s.menu_items) ? s.menu_items : []
              return {
                id: String(301 + idx),
                order_id: orderId,
                service_date: s.service_date,
                meal_period: s.meal_period,
                ready_time: s.ready_time ?? null,
                portion_count: s.portion_count,
                serving_style: s.serving_style ?? null,
                package_name: s.package_name ?? null,
                unit_price: typeof s.unit_price === 'number' ? String(s.unit_price) : null,
                service_amount:
                  typeof s.service_amount === 'number' ? String(s.service_amount) : null,
                notes: s.notes ?? null,
                created_at: nowIso,
                updated_at: nowIso,
                menu_items: items.map((item, itemIdx) => {
                  const m = item as Record<string, unknown>
                  return {
                    id: String(401 + itemIdx),
                    service_id: String(301 + idx),
                    item_name: m.item_name,
                    quantity: typeof m.quantity === 'number' ? String(m.quantity) : null,
                    quantity_unit: m.quantity_unit ?? null,
                    sort_order: itemIdx + 1,
                    notes: m.notes ?? null,
                    created_at: nowIso,
                  }
                }),
              }
            }),
          }),
        )
      }

      case 'GET /users':
        return json(200, ok(emptyPage))

      default: {
        const orderMatch = /^\/orders\/([^/]+)$/.exec(pathname)
        if (orderMatch) {
          const orderId = decodeURIComponent(orderMatch[1])
          const foundIdx = orders.findIndex((item) => item.id === orderId)
          if (request.method() === 'GET') {
            return foundIdx >= 0
              ? json(200, ok(orders[foundIdx]))
              : json(404, fail('ORDER_NOT_FOUND', 'Pesanan tidak ditemukan.'))
          }
          if (request.method() === 'PATCH') {
            if (foundIdx < 0) {
              return json(404, fail('ORDER_NOT_FOUND', 'Pesanan tidak ditemukan.'))
            }
            const body = (request.postDataJSON() ?? {}) as Record<string, unknown>
            const current = orders[foundIdx]
            const updated: CateringOrder = {
              ...current,
              ...(body.event_label !== undefined
                ? { event_label: (body.event_label as string | null) ?? null }
                : {}),
              ...(body.source_channel !== undefined
                ? {
                    source_channel:
                      (body.source_channel as CateringOrder['source_channel']) ?? null,
                  }
                : {}),
              ...(typeof body.delivery_address === 'string'
                ? { delivery_address: body.delivery_address }
                : {}),
              ...(body.total_amount !== undefined
                ? {
                    total_amount:
                      typeof body.total_amount === 'number' ? String(body.total_amount) : null,
                  }
                : {}),
              ...(body.notes !== undefined ? { notes: (body.notes as string | null) ?? null } : {}),
              updated_at: '2026-12-18T03:00:00.000Z',
            }
            orders[foundIdx] = updated
            return json(200, ok(updated))
          }
          if (request.method() === 'DELETE') {
            if (foundIdx < 0) {
              return json(404, fail('ORDER_NOT_FOUND', 'Pesanan tidak ditemukan.'))
            }
            orders.splice(foundIdx, 1)
            return json(200, ok({ id: orderId, deleted: true }))
          }
        }
        return json(404, fail('NOT_FOUND', `Mock belum ada untuk ${request.method()} ${pathname}`))
      }
    }
  })
}
