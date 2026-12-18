import { describe, expect, it, vi } from 'vitest'
import type { CateringOrder } from '@/api/orders'
import {
  buildMonthlyRecapFromOrders,
  enumerateMonths,
  getAvailableOrderMonths,
  parseRupiahBigInt,
  shiftYearMonth,
} from '@/lib/recap-calculator'
import recapFixture from '../../../express/tests/fixtures/orders/recap.json'

function makeOrder(overrides: Partial<CateringOrder> = {}): CateringOrder {
  return {
    id: '1',
    user_id: '1',
    event_label: null,
    source_channel: null,
    delivery_address: 'Jl. Contoh No. 1',
    total_amount: null,
    notes: null,
    created_at: '2026-10-01T00:00:00.000Z',
    updated_at: '2026-10-01T00:00:00.000Z',
    services: [],
    ...overrides,
  }
}

describe('buildMonthlyRecapFromOrders (fixture recap.json)', () => {
  it('menghitung tepat sesuai express/tests/fixtures/orders/recap.json', () => {
    const fixture = recapFixture as {
      orders: Array<{
        order: {
          event_label: string | null
          source_channel: 'whatsapp' | 'tiktok' | 'langsung' | 'lainnya' | null
          delivery_address: string
          total_amount: number | null
          notes: string | null
          services: Array<{
            service_date: string
            meal_period: 'pagi' | 'siang' | 'malam'
            ready_time: string | null
            portion_count: number
            serving_style: 'prasmanan' | 'nasi_kotak' | 'lainnya' | null
            package_name: string | null
            unit_price: number | null
            service_amount: number | null
            notes: string | null
          }>
        }
      }>
    }

    const orders: CateringOrder[] = fixture.orders.map((entry, idx) =>
      makeOrder({
        id: String(idx + 1),
        event_label: entry.order.event_label,
        source_channel: entry.order.source_channel,
        delivery_address: entry.order.delivery_address,
        total_amount: entry.order.total_amount === null ? null : String(entry.order.total_amount),
        notes: entry.order.notes,
        services: entry.order.services.map((svc, sIdx) => ({
          id: String(idx * 10 + sIdx + 1),
          order_id: String(idx + 1),
          service_date: svc.service_date,
          meal_period: svc.meal_period,
          ready_time: svc.ready_time,
          portion_count: svc.portion_count,
          serving_style: svc.serving_style,
          package_name: svc.package_name,
          unit_price: svc.unit_price === null ? null : String(svc.unit_price),
          service_amount: svc.service_amount === null ? null : String(svc.service_amount),
          notes: svc.notes,
          created_at: '2026-10-01T00:00:00.000Z',
          updated_at: '2026-10-01T00:00:00.000Z',
          menu_items: [],
        })),
      }),
    )

    const { recap } = buildMonthlyRecapFromOrders(orders, '2026-10', '2026-12')

    expect(recap).toEqual({
      from: '2026-10',
      to: '2026-12',
      items: [
        {
          month: '2026-10',
          orders: 2,
          portions: 180,
          nominal: '5180000',
          by_meal_period: { pagi: 40, siang: 140, malam: 0 },
          by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 180 },
        },
        {
          month: '2026-11',
          orders: 2,
          portions: 95,
          nominal: '2275000',
          by_meal_period: { pagi: 0, siang: 30, malam: 65 },
          by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 95 },
        },
        {
          month: '2026-12',
          orders: 0,
          portions: 0,
          nominal: '0',
          by_meal_period: { pagi: 0, siang: 0, malam: 0 },
          by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
        },
      ],
      summary: { orders: 4, portions: 275, nominal: '7455000' },
    })
  })
})

describe('buildMonthlyRecapFromOrders (edge cases)', () => {
  it('menghitung pesanan multi-hari lintas bulan hanya di bulan MIN(service_date)', () => {
    const crossMonthOrder = makeOrder({
      id: '10',
      total_amount: '4500000',
      source_channel: 'whatsapp',
      services: [
        {
          id: '102',
          order_id: '10',
          service_date: '2026-11-01',
          meal_period: 'pagi',
          ready_time: null,
          portion_count: 60,
          serving_style: 'prasmanan',
          package_name: null,
          unit_price: null,
          service_amount: null,
          notes: null,
          created_at: '2026-10-01T00:00:00.000Z',
          updated_at: '2026-10-01T00:00:00.000Z',
          menu_items: [],
        },
        {
          id: '101',
          order_id: '10',
          service_date: '2026-10-31',
          meal_period: 'malam',
          ready_time: null,
          portion_count: 40,
          serving_style: 'nasi_kotak',
          package_name: null,
          unit_price: null,
          service_amount: null,
          notes: null,
          created_at: '2026-10-01T00:00:00.000Z',
          updated_at: '2026-10-01T00:00:00.000Z',
          menu_items: [],
        },
      ],
    })

    const { recap } = buildMonthlyRecapFromOrders([crossMonthOrder], '2026-10', '2026-11')

    expect(recap.items[0]).toEqual({
      month: '2026-10',
      orders: 1,
      portions: 100,
      nominal: '4500000',
      by_meal_period: { pagi: 60, siang: 0, malam: 40 },
      by_serving_style: { prasmanan: 60, nasi_kotak: 40, lainnya: 0, tidak_disebutkan: 0 },
    })
    expect(recap.items[1]).toEqual({
      month: '2026-11',
      orders: 0,
      portions: 0,
      nominal: '0',
      by_meal_period: { pagi: 0, siang: 0, malam: 0 },
      by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
    })
  })

  it('menjumlahkan nominal besar melebihi MAX_SAFE_INTEGER dengan BigInt dan melewati order tanpa jadwal', () => {
    const hugeA = makeOrder({
      id: '1',
      total_amount: '9007199254740993',
      services: [
        {
          id: '11',
          order_id: '1',
          service_date: '2026-12-05',
          meal_period: 'siang',
          ready_time: null,
          portion_count: 10,
          serving_style: null,
          package_name: null,
          unit_price: null,
          service_amount: null,
          notes: null,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          menu_items: [],
        },
      ],
    })
    const hugeB = makeOrder({
      id: '2',
      total_amount: '2',
      services: [
        {
          id: '21',
          order_id: '2',
          service_date: '2026-12-10',
          meal_period: 'siang',
          ready_time: null,
          portion_count: 20,
          serving_style: null,
          package_name: null,
          unit_price: null,
          service_amount: null,
          notes: null,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          menu_items: [],
        },
      ],
    })
    const noServices = makeOrder({ id: '3', total_amount: '999999', services: [] })

    const { recap } = buildMonthlyRecapFromOrders([hugeA, hugeB, noServices], '2026-12', '2026-12')

    expect(recap.items[0].orders).toBe(2)
    expect(recap.items[0].portions).toBe(30)
    expect(recap.items[0].nominal).toBe('9007199254740995')
  })
})

describe('parseRupiahBigInt & helper bulan', () => {
  it('mengembalikan 0n dan mencatat console.warn jika nilai non-integer', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(parseRupiahBigInt('1200000.00')).toBe(0n)
    expect(parseRupiahBigInt('abc')).toBe(0n)
    expect(warnSpy).toHaveBeenCalledTimes(2)

    warnSpy.mockRestore()
  })

  it('enumerateMonths mengurutkan lintas tahun dan menolak rentang tidak valid', () => {
    expect(enumerateMonths('2026-11', '2027-02')).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ])
    expect(enumerateMonths('2026-12', '2026-10')).toEqual([])
    expect(enumerateMonths('2026-13', '2026-12')).toEqual([])
  })

  it('shiftYearMonth menangani pergantian tahun maju dan mundur', () => {
    expect(shiftYearMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftYearMonth('2027-01', -1)).toBe('2026-12')
  })

  it('getAvailableOrderMonths mengembalikan bulan unik terurut menurun', () => {
    const orders = [
      makeOrder({
        id: '1',
        services: [
          {
            id: '1',
            order_id: '1',
            service_date: '2026-10-05',
            meal_period: 'pagi',
            ready_time: null,
            portion_count: 10,
            serving_style: null,
            package_name: null,
            unit_price: null,
            service_amount: null,
            notes: null,
            created_at: '',
            updated_at: '',
            menu_items: [],
          },
        ],
      }),
      makeOrder({
        id: '2',
        services: [
          {
            id: '2',
            order_id: '2',
            service_date: '2026-12-01',
            meal_period: 'siang',
            ready_time: null,
            portion_count: 10,
            serving_style: null,
            package_name: null,
            unit_price: null,
            service_amount: null,
            notes: null,
            created_at: '',
            updated_at: '',
            menu_items: [],
          },
        ],
      }),
      makeOrder({
        id: '3',
        services: [
          {
            id: '3',
            order_id: '3',
            service_date: '2026-10-20',
            meal_period: 'malam',
            ready_time: null,
            portion_count: 10,
            serving_style: null,
            package_name: null,
            unit_price: null,
            service_amount: null,
            notes: null,
            created_at: '',
            updated_at: '',
            menu_items: [],
          },
        ],
      }),
    ]

    expect(getAvailableOrderMonths(orders)).toEqual(['2026-12', '2026-10'])
  })
})

describe('groupOrdersByEarliestMonth', () => {
  it('groups by earliest service month within range and skips orders without services', async () => {
    const { groupOrdersByEarliestMonth } = await import('@/lib/recap-calculator')
    const crossMonth = makeOrder({
      id: '2',
      services: [
        { ...baseService('2a'), service_date: '2026-12-02' },
        { ...baseService('2b'), service_date: '2026-11-30' },
      ],
    })
    const december = makeOrder({
      id: '10',
      services: [{ ...baseService('10a'), service_date: '2026-12-01' }],
    })
    const decemberEarlierId = makeOrder({
      id: '3',
      services: [{ ...baseService('3a'), service_date: '2026-12-01' }],
    })
    const outside = makeOrder({
      id: '4',
      services: [{ ...baseService('4a'), service_date: '2027-01-05' }],
    })
    const empty = makeOrder({ id: '5', services: [] })

    const grouped = groupOrdersByEarliestMonth(
      [crossMonth, december, decemberEarlierId, outside, empty],
      '2026-11',
      '2026-12',
    )
    expect(Object.keys(grouped).sort()).toEqual(['2026-11', '2026-12'])
    expect(grouped['2026-11'].map((order) => order.id)).toEqual(['2'])
    expect(grouped['2026-12'].map((order) => order.id)).toEqual(['3', '10'])
  })
})

function baseService(id: string): CateringOrder['services'][number] {
  return {
    id,
    order_id: '1',
    service_date: '2026-12-01',
    meal_period: 'pagi',
    ready_time: null,
    portion_count: 10,
    serving_style: null,
    package_name: null,
    unit_price: null,
    service_amount: null,
    notes: null,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    menu_items: [],
  }
}
