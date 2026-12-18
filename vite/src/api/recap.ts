import { apiRequest, withQuery } from '@/api/client'
import { type CateringOrder, listCateringOrders } from '@/api/orders'
import {
  buildMonthlyRecapFromOrders,
  getAvailableOrderMonths,
  groupOrdersByEarliestMonth,
  type MonthlyRecapOrderBreakdown,
  type MonthlyRecapResponse,
} from '@/lib/recap-calculator'

export type {
  MonthlyRecapItem,
  MonthlyRecapOrderBreakdown,
  MonthlyRecapResponse,
  MonthlyRecapSummary,
  RecapByMealPeriod,
  RecapByServingStyle,
  RecapChannelCounts,
  RecapOrderSummary,
} from '@/lib/recap-calculator'

export const RECAP_DATA_SOURCE = 'backend_recap_api' as const
export const RECAP_PAGE_LIMIT = 100
export const RECAP_MAX_PAGES = 50
export const RECAP_MAX_AGGREGATED_ORDERS = RECAP_PAGE_LIMIT * RECAP_MAX_PAGES

export interface MonthlyRecapQuery {
  from: string
  to: string
}

export interface MonthlyRecapResult {
  recap: MonthlyRecapResponse
  breakdownByMonth: Record<string, MonthlyRecapOrderBreakdown>
  ordersByMonth: Record<string, CateringOrder[]>
  availableMonths: string[]
  truncated: boolean
  maxAggregatedOrders: number
}

export function fetchBackendMonthlyRecap(query: MonthlyRecapQuery): Promise<MonthlyRecapResponse> {
  return apiRequest<MonthlyRecapResponse>(
    withQuery('/orders/recap', { from: query.from, to: query.to }),
    { requiresAuth: true },
  )
}

export async function fetchAllUserOrders(
  maxPages = RECAP_MAX_PAGES,
): Promise<{ orders: CateringOrder[]; truncated: boolean }> {
  const orders: CateringOrder[] = []
  let page = 1
  let totalPages = 1

  while (page <= totalPages && page <= maxPages) {
    const result = await listCateringOrders({ page, limit: RECAP_PAGE_LIMIT })
    orders.push(...result.items)
    totalPages = result.pagination.total_pages
    if (result.items.length === 0) break
    page += 1
  }

  return {
    orders,
    truncated: totalPages > maxPages,
  }
}

export async function getMonthlyRecap(query: MonthlyRecapQuery): Promise<MonthlyRecapResult> {
  const [recap, { orders, truncated }] = await Promise.all([
    fetchBackendMonthlyRecap(query),
    fetchAllUserOrders(RECAP_MAX_PAGES),
  ])
  const { breakdownByMonth } = buildMonthlyRecapFromOrders(orders, query.from, query.to)
  return {
    recap,
    breakdownByMonth,
    ordersByMonth: groupOrdersByEarliestMonth(orders, query.from, query.to),
    availableMonths: getAvailableOrderMonths(orders),
    truncated,
    maxAggregatedOrders: RECAP_MAX_AGGREGATED_ORDERS,
  }
}
