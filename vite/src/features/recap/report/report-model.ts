import type { MealPeriod, OrderMenuItem, ServingStyle } from '@/api/order-services'
import type { CateringOrder, SourceChannel } from '@/api/orders'
import type { MonthlyRecapItem, MonthlyRecapOrderBreakdown } from '@/api/recap'
import {
  formatMonthLabelId,
  getMealPeriodLabel,
  getSourceChannelLabel,
  MEAL_PERIOD_ORDER,
  sortServicesChronologically,
} from '@/lib/formatters'

export interface ReportBreakdownRow {
  key: string
  label: string
  portions: number
  percent: number
}

export interface ReportChannelRow {
  key: string
  label: string
  count: number
}

export interface ReportOrderRow {
  no: number
  orderId: string
  earliestDate: string
  eventLabel: string | null
  deliveryAddress: string
  mealPeriods: MealPeriod[]
  serviceCount: number
  portions: number
  nominal: string | null
  channel: SourceChannel | null
}

export interface ReportServiceRow {
  orderId: string
  serviceDate: string
  mealPeriod: MealPeriod
  readyTime: string | null
  servingStyle: ServingStyle | null
  packageName: string | null
  portions: number
  unitPrice: string | null
  serviceAmount: string | null
  menu: string
  eventLabel: string | null
  deliveryAddress: string
  channel: SourceChannel | null
  orderTotal: string | null
}

export interface RecapReport {
  month: string
  periodLabel: string
  generatedAtLabel: string
  isEmpty: boolean
  kpi: { orders: number; portions: number; nominal: string }
  byMealPeriod: ReportBreakdownRow[]
  byServingStyle: ReportBreakdownRow[]
  byChannel: ReportChannelRow[]
  orderRows: ReportOrderRow[]
  serviceRows: ReportServiceRow[]
  truncated: boolean
}

export interface BuildRecapReportInput {
  month: string
  item: MonthlyRecapItem
  breakdown: MonthlyRecapOrderBreakdown
  orders: readonly CateringOrder[]
  truncated: boolean
  generatedAt: Date
}

const MEAL_PERIODS: MealPeriod[] = ['pagi', 'siang', 'malam']
const SERVING_STYLE_ROWS: { key: ServingStyle | 'tidak_disebutkan'; label: string }[] = [
  { key: 'prasmanan', label: 'Prasmanan' },
  { key: 'nasi_kotak', label: 'Nasi Kotak' },
  { key: 'lainnya', label: 'Lainnya' },
  { key: 'tidak_disebutkan', label: 'Tidak disebutkan' },
]
const CHANNEL_KEYS: (SourceChannel | 'tidak_disebutkan')[] = [
  'whatsapp',
  'tiktok',
  'langsung',
  'lainnya',
  'tidak_disebutkan',
]

function toPercent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0
}

function formatQuantity(value: string): string {
  const numeric = Number(value)
  return Number.isFinite(numeric)
    ? numeric.toLocaleString('id-ID', { maximumFractionDigits: 2 })
    : value
}

function formatMenu(items: readonly OrderMenuItem[]): string {
  return [...items]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((item) => {
      if (!item.quantity) return item.item_name
      const quantity = [formatQuantity(item.quantity), item.quantity_unit].filter(Boolean).join(' ')
      return `${quantity} ${item.item_name}`
    })
    .join('; ')
}

function formatGeneratedAt(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date)
}

export function buildRecapReport(input: BuildRecapReportInput): RecapReport {
  const { item, breakdown, orders, month } = input
  const ordersById = new Map(orders.map((order) => [order.id, order]))

  const orderRows: ReportOrderRow[] = breakdown.orders.map((summary, index) => {
    const order = ordersById.get(summary.id)
    const periods = new Set(order?.services.map((service) => service.meal_period) ?? [])
    return {
      no: index + 1,
      orderId: summary.id,
      earliestDate: summary.earliest_date,
      eventLabel: summary.event_label,
      deliveryAddress: summary.delivery_address,
      mealPeriods: [...periods].sort((a, b) => MEAL_PERIOD_ORDER[a] - MEAL_PERIOD_ORDER[b]),
      serviceCount: summary.service_count,
      portions: summary.portion_count,
      nominal: summary.total_amount,
      channel: summary.source_channel,
    }
  })

  const orderedOrders = breakdown.orders
    .map((summary) => ordersById.get(summary.id))
    .filter((order): order is CateringOrder => Boolean(order))

  const serviceRows: ReportServiceRow[] = orderedOrders.flatMap((order) =>
    sortServicesChronologically(order.services).map((service) => ({
      orderId: order.id,
      serviceDate: service.service_date,
      mealPeriod: service.meal_period,
      readyTime: service.ready_time,
      servingStyle: service.serving_style,
      packageName: service.package_name,
      portions: service.portion_count,
      unitPrice: service.unit_price,
      serviceAmount: service.service_amount,
      menu: formatMenu(service.menu_items),
      eventLabel: order.event_label,
      deliveryAddress: order.delivery_address,
      channel: order.source_channel,
      orderTotal: order.total_amount,
    })),
  )

  return {
    month,
    periodLabel: formatMonthLabelId(month),
    generatedAtLabel: formatGeneratedAt(input.generatedAt),
    isEmpty: item.orders === 0,
    kpi: { orders: item.orders, portions: item.portions, nominal: item.nominal },
    byMealPeriod: MEAL_PERIODS.map((period) => ({
      key: period,
      label: getMealPeriodLabel(period),
      portions: item.by_meal_period[period],
      percent: toPercent(item.by_meal_period[period], item.portions),
    })),
    byServingStyle: SERVING_STYLE_ROWS.map((row) => ({
      key: row.key,
      label: row.label,
      portions: item.by_serving_style[row.key],
      percent: toPercent(item.by_serving_style[row.key], item.portions),
    })),
    byChannel: CHANNEL_KEYS.map((key) => ({
      key,
      label: getSourceChannelLabel(key === 'tidak_disebutkan' ? null : key),
      count: breakdown.byChannel[key],
    })),
    orderRows,
    serviceRows,
    truncated: input.truncated,
  }
}

export function getRecapReportFileBase(month: string): string {
  return `rekap-masakan-kartika-${month}`
}
