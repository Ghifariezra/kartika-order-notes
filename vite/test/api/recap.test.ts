import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/api/client'
import type { CateringOrder } from '@/api/orders'
import {
  getMonthlyRecap,
  type MonthlyRecapResponse,
  RECAP_DATA_SOURCE,
  RECAP_MAX_AGGREGATED_ORDERS,
  RECAP_MAX_PAGES,
  RECAP_PAGE_LIMIT,
} from '@/api/recap'
import { mockFetch, okResponse } from '../helpers/http'

function makeOrder(id: string, date: string, amount: string | null): CateringOrder {
  return {
    id,
    user_id: '1',
    event_label: `Acara ${id}`,
    source_channel: 'whatsapp',
    delivery_address: 'Jl. Contoh',
    total_amount: amount,
    notes: null,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    services: [
      {
        id: `${id}0`,
        order_id: id,
        service_date: date,
        meal_period: 'siang',
        ready_time: null,
        portion_count: 25,
        serving_style: 'prasmanan',
        package_name: null,
        unit_price: null,
        service_amount: null,
        notes: null,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        menu_items: [],
      },
    ],
  }
}

function makeBackendRecap(from: string, to: string, orders: number): MonthlyRecapResponse {
  return {
    from,
    to,
    items: [
      {
        month: from,
        orders,
        portions: orders * 25,
        nominal: String(orders * 1_000_000),
        by_meal_period: { pagi: 0, siang: orders * 25, malam: 0 },
        by_serving_style: {
          prasmanan: orders * 25,
          nasi_kotak: 0,
          lainnya: 0,
          tidak_disebutkan: 0,
        },
      },
    ],
    summary: {
      orders,
      portions: orders * 25,
      nominal: String(orders * 1_000_000),
    },
  }
}

describe('api/recap', () => {
  let fetchMock: ReturnType<typeof mockFetch>

  beforeEach(() => {
    fetchMock = mockFetch()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('memanggil GET /orders/recap sebagai sumber otoritatif dan tetap memuat availableMonths dari GET /orders', async () => {
    expect(RECAP_DATA_SOURCE).toBe('backend_recap_api')

    const backendRecap: MonthlyRecapResponse = {
      from: '2026-11',
      to: '2026-12',
      items: [
        ...makeBackendRecap('2026-11', '2026-11', 1).items,
        {
          month: '2026-12',
          orders: 1,
          portions: 25,
          nominal: '1500000',
          by_meal_period: { pagi: 0, siang: 25, malam: 0 },
          by_serving_style: { prasmanan: 25, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
        },
      ],
      summary: { orders: 2, portions: 50, nominal: '2500000' },
    }

    const requestedUrls: string[] = []
    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      requestedUrls.push(url)
      if (url.includes('/orders/recap')) {
        return okResponse(backendRecap)
      }
      const page = Number(new URL(url).searchParams.get('page') ?? '1')
      if (page === 1) {
        return okResponse({
          items: [makeOrder('1', '2026-11-10', '1000000')],
          pagination: { page: 1, limit: RECAP_PAGE_LIMIT, total: 2, total_pages: 2 },
        })
      }
      return okResponse({
        items: [makeOrder('2', '2026-12-05', '1500000')],
        pagination: { page: 2, limit: RECAP_PAGE_LIMIT, total: 2, total_pages: 2 },
      })
    })

    const result = await getMonthlyRecap({ from: '2026-11', to: '2026-12' })

    expect(requestedUrls).toContain(`${API_BASE_URL}/orders/recap?from=2026-11&to=2026-12`)
    expect(requestedUrls).toContain(`${API_BASE_URL}/orders?page=1&limit=${RECAP_PAGE_LIMIT}`)
    expect(requestedUrls).toContain(`${API_BASE_URL}/orders?page=2&limit=${RECAP_PAGE_LIMIT}`)
    expect(result.truncated).toBe(false)
    expect(result.maxAggregatedOrders).toBe(RECAP_MAX_AGGREGATED_ORDERS)
    expect(result.availableMonths).toEqual(['2026-12', '2026-11'])
    expect(result.recap).toEqual(backendRecap)
    expect(result.breakdownByMonth['2026-12'].orders).toHaveLength(1)
    expect(result.ordersByMonth['2026-12'].map((order) => order.id)).toEqual(['2'])
    expect(result.ordersByMonth['2026-11'].map((order) => order.id)).toEqual(['1'])
  })

  it('memakai angka backend GET /orders/recap secara penuh meski daftar GET /orders melewati batas halaman', async () => {
    const backendRecap = makeBackendRecap('2026-12', '2026-12', RECAP_MAX_PAGES + 10)

    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/orders/recap')) {
        return okResponse(backendRecap)
      }
      const page = Number(new URL(url).searchParams.get('page') ?? '1')
      return okResponse({
        items: [makeOrder(String(page), '2026-12-05', '1000000')],
        pagination: {
          page,
          limit: RECAP_PAGE_LIMIT,
          total: (RECAP_MAX_PAGES + 1) * RECAP_PAGE_LIMIT,
          total_pages: RECAP_MAX_PAGES + 1,
        },
      })
    })

    const result = await getMonthlyRecap({ from: '2026-12', to: '2026-12' })

    expect(result.truncated).toBe(true)
    expect(result.recap.items[0].orders).toBe(RECAP_MAX_PAGES + 10)
    expect(result.recap.summary.nominal).toBe(String((RECAP_MAX_PAGES + 10) * 1_000_000))
  })
})
