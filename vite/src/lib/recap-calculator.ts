import type { MealPeriod, ServingStyle } from '@/api/order-services'
import type { CateringOrder, SourceChannel } from '@/api/orders'

export type RecapByMealPeriod = Record<MealPeriod, number>

export type RecapByServingStyle = Record<ServingStyle | 'tidak_disebutkan', number>

export interface MonthlyRecapItem {
  month: string
  orders: number
  portions: number
  nominal: string
  by_meal_period: RecapByMealPeriod
  by_serving_style: RecapByServingStyle
}

export interface MonthlyRecapSummary {
  orders: number
  portions: number
  nominal: string
}

export interface MonthlyRecapResponse {
  from: string
  to: string
  items: MonthlyRecapItem[]
  summary: MonthlyRecapSummary
}

export type RecapChannelCounts = Record<SourceChannel | 'tidak_disebutkan', number>

export interface RecapOrderSummary {
  id: string
  event_label: string | null
  delivery_address: string
  earliest_date: string
  portion_count: number
  total_amount: string | null
  source_channel: SourceChannel | null
  service_count: number
}

export interface MonthlyRecapOrderBreakdown {
  byChannel: RecapChannelCounts
  orders: RecapOrderSummary[]
}

const YEAR_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

export function isValidYearMonth(value: string): boolean {
  return YEAR_MONTH_RE.test(value)
}

export function enumerateMonths(from: string, to: string): string[] {
  if (!isValidYearMonth(from) || !isValidYearMonth(to) || from > to) {
    return []
  }

  const [fromYear, fromMonth] = from.split('-').map(Number)
  const [toYear, toMonth] = to.split('-').map(Number)

  const months: string[] = []
  let year = fromYear
  let month = fromMonth

  while (year < toYear || (year === toYear && month <= toMonth)) {
    months.push(`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }

  return months
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  if (!isValidYearMonth(yearMonth)) {
    return getCurrentYearMonthJakarta()
  }
  const [year, month] = yearMonth.split('-').map(Number)
  const totalMonths = year * 12 + (month - 1) + deltaMonths
  const nextYear = Math.floor(totalMonths / 12)
  const nextMonth = (((totalMonths % 12) + 12) % 12) + 1
  return `${String(Math.max(1970, nextYear)).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`
}

export function getCurrentYearMonthJakarta(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((part) => part.type === 'year')?.value ?? '2026'
  const month = parts.find((part) => part.type === 'month')?.value ?? '12'
  return `${year}-${month}`
}

export function getOrderEarliestServiceDate(order: Pick<CateringOrder, 'services'>): string | null {
  if (order.services.length === 0) return null
  let earliest: string | null = null
  for (const service of order.services) {
    if (!service.service_date) continue
    if (earliest === null || service.service_date < earliest) {
      earliest = service.service_date
    }
  }
  return earliest
}

export function getAvailableOrderMonths(orders: readonly CateringOrder[]): string[] {
  const months = new Set<string>()
  for (const order of orders) {
    const earliest = getOrderEarliestServiceDate(order)
    if (!earliest) continue
    const ym = earliest.slice(0, 7)
    if (isValidYearMonth(ym)) {
      months.add(ym)
    }
  }
  return [...months].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0))
}

export function parseRupiahBigInt(value: string | number | null | undefined): bigint {
  if (value === null || value === undefined || value === '') return 0n
  const raw = typeof value === 'number' ? Math.trunc(value).toString() : value.trim()
  if (!/^\d+$/.test(raw)) {
    console.warn('[recap] Mengabaikan total_amount non-integer:', value)
    return 0n
  }
  return BigInt(raw)
}

interface MutableMonthBucket {
  orders: number
  portions: number
  nominal: bigint
  by_meal_period: RecapByMealPeriod
  by_serving_style: RecapByServingStyle
  byChannel: RecapChannelCounts
  orderSummaries: RecapOrderSummary[]
}

function createEmptyBucket(): MutableMonthBucket {
  return {
    orders: 0,
    portions: 0,
    nominal: 0n,
    by_meal_period: { pagi: 0, siang: 0, malam: 0 },
    by_serving_style: {
      prasmanan: 0,
      nasi_kotak: 0,
      lainnya: 0,
      tidak_disebutkan: 0,
    },
    byChannel: {
      whatsapp: 0,
      tiktok: 0,
      langsung: 0,
      lainnya: 0,
      tidak_disebutkan: 0,
    },
    orderSummaries: [],
  }
}

export function buildMonthlyRecapFromOrders(
  orders: readonly CateringOrder[],
  from: string,
  to: string,
): {
  recap: MonthlyRecapResponse
  breakdownByMonth: Record<string, MonthlyRecapOrderBreakdown>
} {
  const months = enumerateMonths(from, to)
  const buckets = new Map<string, MutableMonthBucket>()

  for (const month of months) {
    buckets.set(month, createEmptyBucket())
  }

  for (const order of orders) {
    const earliestDate = getOrderEarliestServiceDate(order)
    if (!earliestDate) continue

    const monthKey = earliestDate.slice(0, 7)
    const bucket = buckets.get(monthKey)
    if (!bucket) continue

    bucket.orders += 1
    bucket.nominal += parseRupiahBigInt(order.total_amount)
    const channelKey = order.source_channel ?? 'tidak_disebutkan'
    bucket.byChannel[channelKey] += 1

    let orderPortions = 0
    for (const service of order.services) {
      const portions = Number.isFinite(service.portion_count) ? service.portion_count : 0
      orderPortions += portions
      bucket.portions += portions
      bucket.by_meal_period[service.meal_period] += portions
      const styleKey = service.serving_style ?? 'tidak_disebutkan'
      bucket.by_serving_style[styleKey] += portions
    }

    bucket.orderSummaries.push({
      id: order.id,
      event_label: order.event_label,
      delivery_address: order.delivery_address,
      earliest_date: earliestDate,
      portion_count: orderPortions,
      total_amount: order.total_amount,
      source_channel: order.source_channel,
      service_count: order.services.length,
    })
  }

  let totalOrders = 0
  let totalPortions = 0
  let totalNominal = 0n

  const items: MonthlyRecapItem[] = []
  const breakdownByMonth: Record<string, MonthlyRecapOrderBreakdown> = {}

  for (const month of months) {
    const bucket = buckets.get(month) ?? createEmptyBucket()
    totalOrders += bucket.orders
    totalPortions += bucket.portions
    totalNominal += bucket.nominal

    items.push({
      month,
      orders: bucket.orders,
      portions: bucket.portions,
      nominal: bucket.nominal.toString(),
      by_meal_period: bucket.by_meal_period,
      by_serving_style: bucket.by_serving_style,
    })

    bucket.orderSummaries.sort((a, b) => {
      if (a.earliest_date !== b.earliest_date) {
        return a.earliest_date < b.earliest_date ? -1 : 1
      }
      return a.id.localeCompare(b.id, undefined, { numeric: true })
    })

    breakdownByMonth[month] = {
      byChannel: bucket.byChannel,
      orders: bucket.orderSummaries,
    }
  }

  return {
    recap: {
      from,
      to,
      items,
      summary: {
        orders: totalOrders,
        portions: totalPortions,
        nominal: totalNominal.toString(),
      },
    },
    breakdownByMonth,
  }
}

export function groupOrdersByEarliestMonth(
  orders: readonly CateringOrder[],
  from: string,
  to: string,
): Record<string, CateringOrder[]> {
  const months = new Set(enumerateMonths(from, to))
  const grouped: Record<string, { order: CateringOrder; earliest: string }[]> = {}

  for (const order of orders) {
    const earliest = getOrderEarliestServiceDate(order)
    if (!earliest) continue
    const monthKey = earliest.slice(0, 7)
    if (!months.has(monthKey)) continue
    grouped[monthKey] ??= []
    grouped[monthKey].push({ order, earliest })
  }

  const result: Record<string, CateringOrder[]> = {}
  for (const [month, entries] of Object.entries(grouped)) {
    entries.sort((a, b) => {
      if (a.earliest !== b.earliest) return a.earliest < b.earliest ? -1 : 1
      return a.order.id.localeCompare(b.order.id, undefined, { numeric: true })
    })
    result[month] = entries.map((entry) => entry.order)
  }
  return result
}
