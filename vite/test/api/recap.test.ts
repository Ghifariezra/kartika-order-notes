import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/api/client'
import type { CateringOrder } from '@/api/orders'
import {
  getMonthlyRecap,
  RECAP_MAX_AGGREGATED_ORDERS,
  RECAP_MAX_PAGES,
  RECAP_PAGE_LIMIT,
} from '@/api/recap'
import { callAt, mockFetch, okResponse } from '../helpers/http'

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

describe('api/recap', () => {
  let fetchMock: ReturnType<typeof mockFetch>

  beforeEach(() => {
    fetchMock = mockFetch()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('memuat seluruh halaman GET /orders lalu menghitung rekap & availableMonths', async () => {
    fetchMock
      .mockResolvedValueOnce(
        okResponse({
          items: [makeOrder('1', '2026-11-10', '1000000')],
          pagination: { page: 1, limit: RECAP_PAGE_LIMIT, total: 2, total_pages: 2 },
        }),
      )
      .mockResolvedValueOnce(
        okResponse({
          items: [makeOrder('2', '2026-12-05', '1500000')],
          pagination: { page: 2, limit: RECAP_PAGE_LIMIT, total: 2, total_pages: 2 },
        }),
      )

    const result = await getMonthlyRecap({ from: '2026-11', to: '2026-12' })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(callAt(fetchMock, 0).url).toBe(`${API_BASE_URL}/orders?page=1&limit=${RECAP_PAGE_LIMIT}`)
    expect(callAt(fetchMock, 1).url).toBe(`${API_BASE_URL}/orders?page=2&limit=${RECAP_PAGE_LIMIT}`)
    expect(result.truncated).toBe(false)
    expect(result.maxAggregatedOrders).toBe(RECAP_MAX_AGGREGATED_ORDERS)
    expect(result.availableMonths).toEqual(['2026-12', '2026-11'])
    expect(result.recap.summary).toEqual({ orders: 2, portions: 50, nominal: '2500000' })
  })

  it('menandai truncated=true bila total_pages melebihi RECAP_MAX_PAGES', async () => {
    fetchMock.mockImplementation(async (url) => {
      const page = Number(new URL(String(url)).searchParams.get('page') ?? '1')
      return okResponse({
        items: [makeOrder(String(page), '2026-12-05', '100000')],
        pagination: {
          page,
          limit: RECAP_PAGE_LIMIT,
          total: (RECAP_MAX_PAGES + 1) * RECAP_PAGE_LIMIT,
          total_pages: RECAP_MAX_PAGES + 1,
        },
      })
    })

    const result = await getMonthlyRecap({ from: '2026-12', to: '2026-12' })

    expect(fetchMock).toHaveBeenCalledTimes(RECAP_MAX_PAGES)
    expect(result.truncated).toBe(true)
    expect(result.recap.items[0].orders).toBe(RECAP_MAX_PAGES)
  })
})
