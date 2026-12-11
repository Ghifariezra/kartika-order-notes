import { type CateringOrder, listCateringOrders } from '@/api/orders'
import {
  buildMonthlyRecapFromOrders,
  type MonthlyRecapOrderBreakdown,
  type MonthlyRecapResponse,
} from '@/features/recap/recap-calculator'

export type {
  MonthlyRecapItem,
  MonthlyRecapOrderBreakdown,
  MonthlyRecapResponse,
  MonthlyRecapSummary,
  RecapByMealPeriod,
  RecapByServingStyle,
  RecapChannelCounts,
  RecapOrderSummary,
} from '@/features/recap/recap-calculator'

/**
 * Sumber data rekap saat ini.
 * Saat endpoint GET /api/v1/orders/recap (Issue #14) sudah aktif di Express,
 * ubah adapter getMonthlyRecap() di bawah untuk memanggil endpoint backend tersebut.
 */
export const RECAP_DATA_SOURCE = 'orders_client_aggregation' as const

export interface MonthlyRecapQuery {
  from: string
  to: string
}

export async function fetchAllUserOrders(
  maxPages = 50,
): Promise<{ orders: CateringOrder[]; truncated: boolean }> {
  const orders: CateringOrder[] = []
  let page = 1
  let totalPages = 1

  while (page <= totalPages && page <= maxPages) {
    const result = await listCateringOrders({ page, limit: 100 })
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

export async function getMonthlyRecap(query: MonthlyRecapQuery): Promise<{
  recap: MonthlyRecapResponse
  breakdownByMonth: Record<string, MonthlyRecapOrderBreakdown>
  truncated: boolean
}> {
  const { orders, truncated } = await fetchAllUserOrders()
  const { recap, breakdownByMonth } = buildMonthlyRecapFromOrders(orders, query.from, query.to)
  return { recap, breakdownByMonth, truncated }
}
