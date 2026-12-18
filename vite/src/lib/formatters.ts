import type { MealPeriod, ServingStyle } from '@/api/order-services'
import type { SourceChannel } from '@/api/orders'

export const MEAL_PERIOD_ORDER: Record<MealPeriod, number> = {
  pagi: 1,
  siang: 2,
  malam: 3,
}

export const MEAL_PERIOD_LABELS: Record<MealPeriod, string> = {
  pagi: 'Pagi',
  siang: 'Siang',
  malam: 'Malam',
}

export const SOURCE_CHANNEL_LABELS: Record<SourceChannel, string> = {
  whatsapp: 'WhatsApp',
  tiktok: 'TikTok',
  langsung: 'Langsung',
  lainnya: 'Lainnya',
}

export const SERVING_STYLE_LABELS: Record<ServingStyle, string> = {
  prasmanan: 'Prasmanan',
  nasi_kotak: 'Nasi Kotak',
  lainnya: 'Lainnya',
}

export function formatRupiah(
  value: string | number | null | undefined,
  emptyLabel = 'Belum ditentukan',
): string {
  if (value === null || value === undefined || value === '') return emptyLabel
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return emptyLabel
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(numeric)
}

function parseDateSafe(value: string): Date | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(year, month - 1, day)
  }
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function formatDateLongId(value: string): string {
  const date = parseDateSafe(value)
  if (!date) return value
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function formatDateShortId(value: string): string {
  const date = parseDateSafe(value)
  if (!date) return value
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatMonthLabelId(yearMonth: string): string {
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) return yearMonth
  const [year, month] = yearMonth.split('-').map(Number)
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, 1))
}

export function getServingStyleLabel(style: ServingStyle | null | undefined): string {
  if (!style) return 'Belum ditentukan'
  return SERVING_STYLE_LABELS[style]
}

export function getMealPeriodAccentClass(period: MealPeriod): string {
  switch (period) {
    case 'pagi':
      return 'border-l-4 border-l-meal-pagi'
    case 'siang':
      return 'border-l-4 border-l-meal-siang'
    case 'malam':
      return 'border-l-4 border-l-meal-malam'
  }
}

export function sortServicesChronologically<
  T extends { service_date: string; meal_period: MealPeriod; id: string },
>(services: readonly T[]): T[] {
  return [...services].sort((a, b) => {
    if (a.service_date !== b.service_date) {
      return a.service_date < b.service_date ? -1 : 1
    }
    const periodDiff = MEAL_PERIOD_ORDER[a.meal_period] - MEAL_PERIOD_ORDER[b.meal_period]
    if (periodDiff !== 0) return periodDiff
    return a.id.localeCompare(b.id, undefined, { numeric: true })
  })
}

export function getMealPeriodLabel(period: MealPeriod): string {
  return MEAL_PERIOD_LABELS[period]
}

export function getSourceChannelLabel(channel: SourceChannel | null | undefined): string {
  return channel ? SOURCE_CHANNEL_LABELS[channel] : 'Tidak disebutkan'
}
