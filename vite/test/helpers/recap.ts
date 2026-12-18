import type { MonthlyRecapResult } from '@/api/recap'
import { makeMenuItem, makeService, makeTestOrder } from './orders'

export function makeEmptyRecapResult(
  month: string,
  availableMonths: string[] = [],
): MonthlyRecapResult {
  return {
    recap: {
      from: month,
      to: month,
      items: [
        {
          month,
          orders: 0,
          portions: 0,
          nominal: '0',
          by_meal_period: { pagi: 0, siang: 0, malam: 0 },
          by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
        },
      ],
      summary: { orders: 0, portions: 0, nominal: '0' },
    },
    ordersByMonth: {},
    breakdownByMonth: {
      [month]: {
        byChannel: { whatsapp: 0, tiktok: 0, langsung: 0, lainnya: 0, tidak_disebutkan: 0 },
        orders: [],
      },
    },
    availableMonths,
    truncated: false,
    maxAggregatedOrders: 5000,
  }
}

export function makeFilledRecapResult(month = '2026-12'): MonthlyRecapResult {
  const order = makeTestOrder({
    id: '2',
    event_label: 'Uji Live Production QA',
    delivery_address: 'SDN 1 Bandung',
    source_channel: 'tiktok',
    total_amount: '1500000',
    services: [
      makeService({
        id: '5',
        order_id: '2',
        service_date: `${month}-18`,
        meal_period: 'siang',
        portion_count: 50,
        serving_style: 'nasi_kotak',
        menu_items: [makeMenuItem({ item_name: 'Ayam Bakar' })],
      }),
    ],
  })
  return {
    recap: {
      from: month,
      to: month,
      items: [
        {
          month,
          orders: 1,
          portions: 50,
          nominal: '1500000',
          by_meal_period: { pagi: 0, siang: 50, malam: 0 },
          by_serving_style: { prasmanan: 0, nasi_kotak: 50, lainnya: 0, tidak_disebutkan: 0 },
        },
      ],
      summary: { orders: 1, portions: 50, nominal: '1500000' },
    },
    ordersByMonth: { [month]: [order] },
    breakdownByMonth: {
      [month]: {
        byChannel: { whatsapp: 0, tiktok: 1, langsung: 0, lainnya: 0, tidak_disebutkan: 0 },
        orders: [
          {
            id: '2',
            event_label: 'Uji Live Production QA',
            delivery_address: 'SDN 1 Bandung',
            earliest_date: `${month}-18`,
            portion_count: 50,
            total_amount: '1500000',
            source_channel: 'tiktok',
            service_count: 1,
          },
        ],
      },
    },
    availableMonths: [month],
    truncated: false,
    maxAggregatedOrders: 5000,
  }
}
