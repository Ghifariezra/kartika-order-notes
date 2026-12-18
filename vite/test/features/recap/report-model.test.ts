import { describe, expect, it } from 'vitest'
import type { MonthlyRecapItem, MonthlyRecapOrderBreakdown } from '@/api/recap'
import { buildRecapReport, getRecapReportFileBase } from '@/features/recap/report/report-model'
import { makeMenuItem, makeService, makeTestOrder } from '../../helpers/orders'

const GENERATED_AT = new Date('2026-12-18T03:00:00.000Z')

function makeItem(overrides: Partial<MonthlyRecapItem> = {}): MonthlyRecapItem {
  return {
    month: '2026-12',
    orders: 2,
    portions: 100,
    nominal: '3500000',
    by_meal_period: { pagi: 25, siang: 50, malam: 25 },
    by_serving_style: { prasmanan: 60, nasi_kotak: 40, lainnya: 0, tidak_disebutkan: 0 },
    ...overrides,
  }
}

const orderA = makeTestOrder({
  id: '1',
  event_label: 'Syukuran Sekolah',
  delivery_address: 'Jl. Merdeka No. 5',
  source_channel: 'whatsapp',
  total_amount: '2000000',
  services: [
    makeService({
      id: '12',
      order_id: '1',
      service_date: '2026-12-05',
      meal_period: 'siang',
      portion_count: 50,
      unit_price: '25000',
      service_amount: '1250000',
      menu_items: [
        makeMenuItem({ id: 'm2', item_name: 'Sambal', sort_order: 2 }),
        makeMenuItem({ id: 'm1', item_name: 'Rendang', quantity: '2', quantity_unit: 'kg' }),
      ],
    }),
    makeService({
      id: '11',
      order_id: '1',
      service_date: '2026-12-05',
      meal_period: 'pagi',
      portion_count: 25,
      serving_style: 'nasi_kotak',
    }),
  ],
})

const orderB = makeTestOrder({
  id: '2',
  event_label: null,
  delivery_address: 'Gedung Serbaguna',
  source_channel: null,
  total_amount: null,
  services: [
    makeService({
      id: '21',
      order_id: '2',
      service_date: '2026-12-09',
      meal_period: 'malam',
      portion_count: 25,
      serving_style: null,
    }),
  ],
})

const breakdown: MonthlyRecapOrderBreakdown = {
  byChannel: { whatsapp: 1, tiktok: 0, langsung: 0, lainnya: 0, tidak_disebutkan: 1 },
  orders: [
    {
      id: '1',
      event_label: 'Syukuran Sekolah',
      delivery_address: 'Jl. Merdeka No. 5',
      earliest_date: '2026-12-05',
      portion_count: 75,
      total_amount: '2000000',
      source_channel: 'whatsapp',
      service_count: 2,
    },
    {
      id: '2',
      event_label: null,
      delivery_address: 'Gedung Serbaguna',
      earliest_date: '2026-12-09',
      portion_count: 25,
      total_amount: null,
      source_channel: null,
      service_count: 1,
    },
  ],
}

function build(overrides: Partial<Parameters<typeof buildRecapReport>[0]> = {}) {
  return buildRecapReport({
    month: '2026-12',
    item: makeItem(),
    breakdown,
    orders: [orderB, orderA],
    truncated: false,
    generatedAt: GENERATED_AT,
    ...overrides,
  })
}

describe('buildRecapReport', () => {
  it('builds kpi and percents', () => {
    const report = build()
    expect(report.periodLabel).toBe('Desember 2026')
    expect(report.isEmpty).toBe(false)
    expect(report.kpi).toEqual({ orders: 2, portions: 100, nominal: '3500000' })
    expect(report.byMealPeriod).toEqual([
      { key: 'pagi', label: 'Pagi', portions: 25, percent: 25 },
      { key: 'siang', label: 'Siang', portions: 50, percent: 50 },
      { key: 'malam', label: 'Malam', portions: 25, percent: 25 },
    ])
    expect(report.byServingStyle.map((row) => row.label)).toEqual([
      'Prasmanan',
      'Nasi Kotak',
      'Lainnya',
      'Tidak disebutkan',
    ])
    expect(report.byServingStyle[0].percent).toBe(60)
    expect(report.byChannel.map((row) => [row.label, row.count])).toEqual([
      ['WhatsApp', 1],
      ['TikTok', 0],
      ['Langsung', 0],
      ['Lainnya', 0],
      ['Tidak disebutkan', 1],
    ])
    expect(report.generatedAtLabel).toContain('2026')
  })

  it('builds order rows in breakdown order with meal periods', () => {
    const report = build()
    expect(report.orderRows.map((row) => [row.no, row.orderId, row.portions])).toEqual([
      [1, '1', 75],
      [2, '2', 25],
    ])
    expect(report.orderRows[0].mealPeriods).toEqual(['pagi', 'siang'])
    expect(report.orderRows[1].mealPeriods).toEqual(['malam'])
  })

  it('builds service rows chronologically with formatted menu', () => {
    const report = build()
    expect(report.serviceRows.map((row) => row.mealPeriod)).toEqual(['pagi', 'siang', 'malam'])
    expect(report.serviceRows[1].menu).toBe('2 kg Rendang; Sambal')
    expect(report.serviceRows[1].orderTotal).toBe('2000000')
  })

  it('formats numeric menu quantities without trailing decimals', () => {
    const order = makeTestOrder({
      id: '9',
      services: [
        makeService({
          id: '91',
          order_id: '9',
          menu_items: [
            makeMenuItem({ id: 'a', item_name: 'Ayam', quantity: '10.00', quantity_unit: 'pcs' }),
            makeMenuItem({
              id: 'b',
              item_name: 'Sambal',
              quantity: '2.50',
              quantity_unit: 'kg',
              sort_order: 2,
            }),
          ],
        }),
      ],
    })
    const report = build({
      breakdown: { ...breakdown, orders: [{ ...breakdown.orders[0], id: '9' }] },
      orders: [order],
    })
    expect(report.serviceRows[0].menu).toBe('10 pcs Ayam; 2,5 kg Sambal')
  })

  it('handles null amounts', () => {
    const report = build()
    expect(report.orderRows[1].nominal).toBeNull()
    expect(report.serviceRows[2].unitPrice).toBeNull()
    expect(report.serviceRows[2].orderTotal).toBeNull()
    expect(report.serviceRows[2].menu).toBe('')
  })

  it('empty month', () => {
    const report = build({
      item: makeItem({
        orders: 0,
        portions: 0,
        nominal: '0',
        by_meal_period: { pagi: 0, siang: 0, malam: 0 },
        by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
      }),
      breakdown: { ...breakdown, orders: [] },
      orders: [],
    })
    expect(report.isEmpty).toBe(true)
    expect(report.byMealPeriod.every((row) => row.percent === 0)).toBe(true)
    expect(report.orderRows).toEqual([])
    expect(report.serviceRows).toEqual([])
  })

  it('truncated passes through', () => {
    expect(build({ truncated: true }).truncated).toBe(true)
  })

  it('builds file base name', () => {
    expect(getRecapReportFileBase('2026-12')).toBe('rekap-masakan-kartika-2026-12')
  })
})
