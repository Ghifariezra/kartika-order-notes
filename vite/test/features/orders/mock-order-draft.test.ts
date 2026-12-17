import { describe, expect, it } from 'vitest'
import type { ParsedOrderDraft } from '@/api/parse-chat'
import {
  buildCreateOrderPayload,
  computeOrderTotalFromServices,
  computeServiceSubtotal,
  createEmptyMenuItem,
  createEmptyOrderDraft,
  createEmptyServiceDraft,
  type DraftOrderService,
  hydrateParsedDraft,
  type OrderDraft,
  validateOrderDraft,
} from '@/features/orders/mock-order-draft'
import { INT_MAX } from '@/features/orders/order-validation'

function makeService(overrides: Partial<DraftOrderService> = {}): DraftOrderService {
  return {
    ...createEmptyServiceDraft(),
    service_date: '2026-12-20',
    meal_period: 'siang',
    portion_count: '30',
    menu_items: [{ ...createEmptyMenuItem(), item_name: 'Nasi putih' }],
    ...overrides,
  }
}

function makeValidDraft(overrides: Partial<OrderDraft> = {}): OrderDraft {
  return {
    ...createEmptyOrderDraft(),
    delivery_address: 'Jl. Melati No. 12',
    services: [makeService()],
    ...overrides,
  }
}

describe('computeServiceSubtotal', () => {
  it('menghitung porsi dikali harga per porsi saat keduanya valid', () => {
    expect(computeServiceSubtotal('40', '30000')).toBe(1_200_000)
  })

  it('mengizinkan harga 0 rupiah', () => {
    expect(computeServiceSubtotal('25', '0')).toBe(0)
  })

  it('mengembalikan null bila salah satu kolom kosong atau tidak valid', () => {
    expect(computeServiceSubtotal('', '30000')).toBeNull()
    expect(computeServiceSubtotal('40', '')).toBeNull()
    expect(computeServiceSubtotal('0', '30000')).toBeNull()
    expect(computeServiceSubtotal('10', '-500')).toBeNull()
    expect(computeServiceSubtotal('10.5', '30000')).toBeNull()
  })
})

describe('computeOrderTotalFromServices', () => {
  it('menjumlahkan seluruh service_amount jika semua jadwal punya subtotal valid', () => {
    const services = [
      makeService({ service_amount: '450000' }),
      makeService({ service_amount: '1050000' }),
    ]

    expect(computeOrderTotalFromServices(services)).toBe(1_500_000)
  })

  it('mengembalikan null jika daftar jadwal kosong', () => {
    expect(computeOrderTotalFromServices([])).toBeNull()
  })

  it('mengembalikan null jika ada jadwal yang belum memiliki service_amount (mencegah total parsial)', () => {
    const services = [
      makeService({ service_amount: '450000' }),
      makeService({ service_amount: '' }),
    ]

    expect(computeOrderTotalFromServices(services)).toBeNull()
  })

  it('mengembalikan null jika ada service_amount negatif atau tidak valid', () => {
    const services = [
      makeService({ service_amount: '450000' }),
      makeService({ service_amount: '-100' }),
    ]

    expect(computeOrderTotalFromServices(services)).toBeNull()
  })
})

describe('hydrateParsedDraft', () => {
  it('mengonversi field nullable menjadi string form dan memetakan uncertain_fields ke key localId stabil', () => {
    const parsed: ParsedOrderDraft = {
      event_label: null,
      source_channel: 'whatsapp',
      delivery_address: null,
      total_amount: 1_500_000,
      notes: 'Catatan acara',
      services: [
        {
          service_date: '2026-12-21',
          meal_period: null,
          ready_time: '15:00',
          portion_count: 25,
          serving_style: 'nasi_kotak',
          package_name: null,
          unit_price: null,
          service_amount: null,
          notes: null,
          menu_items: [
            { item_name: 'Nasi putih', quantity: null, quantity_unit: null, notes: null },
            { item_name: 'Gurame', quantity: 2.5, quantity_unit: 'ekor', notes: null },
          ],
        },
      ],
    }

    const { draft, uncertainKeys } = hydrateParsedDraft(parsed, [
      'delivery_address',
      'services[0].meal_period',
      'services[0].menu_items[1].quantity',
    ])

    expect(draft.delivery_address).toBe('')
    expect(draft.total_amount).toBe('1500000')
    expect(draft.services[0].meal_period).toBe('')
    expect(draft.services[0].portion_count).toBe('25')
    expect(draft.services[0].menu_items[1].quantity).toBe('2.5')

    const svcId = draft.services[0].localId
    const secondMenuId = draft.services[0].menu_items[1].localId
    expect(uncertainKeys).toEqual(
      new Set([
        'delivery_address',
        `service:${svcId}:meal_period`,
        `menu:${secondMenuId}:quantity`,
      ]),
    )
  })

  it('membuat 1 jadwal cadangan jika parsed.services kosong', () => {
    const parsed: ParsedOrderDraft = {
      event_label: null,
      source_channel: null,
      delivery_address: null,
      total_amount: null,
      notes: null,
      services: [],
    }

    const { draft } = hydrateParsedDraft(parsed, [])
    expect(draft.services).toHaveLength(1)
  })
})

describe('validateOrderDraft', () => {
  it('meloloskan draf lengkap yang valid', () => {
    const result = validateOrderDraft(makeValidDraft())
    expect(result.isValid).toBe(true)
    expect(result.errors).toEqual({})
  })

  it('menolak alamat kosong, daftar jadwal kosong, dan nominal negatif', () => {
    const invalid = makeValidDraft({
      delivery_address: '   ',
      total_amount: '-100',
      services: [],
    })

    const result = validateOrderDraft(invalid)
    expect(result.isValid).toBe(false)
    expect(result.errors.delivery_address).toBeTruthy()
    expect(result.errors.total_amount).toBeTruthy()
    expect(result.errors.services_root).toBeTruthy()
  })

  it('menolak tanggal kalender tidak valid, meal_period kosong, porsi invalid, dan jam salah', () => {
    const svc = makeService({
      service_date: '2026-02-31',
      meal_period: '',
      portion_count: '0',
      ready_time: '24:00',
      unit_price: '-1',
      service_amount: '-5',
    })

    const result = validateOrderDraft(makeValidDraft({ services: [svc] }))
    expect(result.isValid).toBe(false)
    expect(result.errors.services?.[svc.localId]).toMatchObject({
      service_date: expect.any(String),
      meal_period: expect.any(String),
      portion_count: expect.any(String),
      ready_time: expect.any(String),
      unit_price: expect.any(String),
      service_amount: expect.any(String),
    })
  })

  it('menolak porsi di atas INT_MAX, nama menu kosong, dan takaran > 2 desimal', () => {
    const badMenuEmpty = createEmptyMenuItem()
    const badMenuQty = {
      ...createEmptyMenuItem(),
      item_name: 'Sambal',
      quantity: '1.001',
    }
    const svc = makeService({
      portion_count: String(INT_MAX + 1),
      menu_items: [badMenuEmpty, badMenuQty],
    })

    const result = validateOrderDraft(makeValidDraft({ services: [svc] }))
    expect(result.isValid).toBe(false)
    expect(result.errors.services?.[svc.localId]?.portion_count).toBeTruthy()
    expect(result.errors.services?.[svc.localId]?.menu_items?.[badMenuEmpty.localId]).toBeTruthy()
    expect(result.errors.services?.[svc.localId]?.menu_items?.[badMenuQty.localId]).toBeTruthy()
  })
})

describe('buildCreateOrderPayload', () => {
  it('mengurutkan jadwal berdasarkan tanggal ASC lalu pagi < siang < malam dan memberi sort_order', () => {
    const draft = makeValidDraft({
      event_label: '  Seminar  ',
      source_channel: '',
      delivery_address: '  Jl. Kenanga No. 5  ',
      total_amount: '2500000',
      notes: '  ',
      services: [
        makeService({ service_date: '2026-12-18', meal_period: 'malam', portion_count: '20' }),
        makeService({ service_date: '2026-12-17', meal_period: 'siang', portion_count: '50' }),
        makeService({
          service_date: '2026-12-17',
          meal_period: 'pagi',
          portion_count: '30',
          unit_price: '20000',
          service_amount: '600000',
          menu_items: [
            { ...createEmptyMenuItem(), item_name: ' Lontong sayur ' },
            { ...createEmptyMenuItem(), item_name: 'Bakwan', quantity: '2.5', quantity_unit: 'kg' },
          ],
        }),
      ],
    })

    const payload = buildCreateOrderPayload(draft)

    expect(payload.event_label).toBe('Seminar')
    expect(payload.source_channel).toBeNull()
    expect(payload.delivery_address).toBe('Jl. Kenanga No. 5')
    expect(payload.total_amount).toBe(2_500_000)
    expect(payload.notes).toBeNull()
    expect(payload.services.map((s) => `${s.service_date}:${s.meal_period}`)).toEqual([
      '2026-12-17:pagi',
      '2026-12-17:siang',
      '2026-12-18:malam',
    ])
    expect(payload.services[0].menu_items).toEqual([
      {
        item_name: 'Lontong sayur',
        quantity: null,
        quantity_unit: null,
        sort_order: 1,
        notes: null,
      },
      {
        item_name: 'Bakwan',
        quantity: 2.5,
        quantity_unit: 'kg',
        sort_order: 2,
        notes: null,
      },
    ])
  })

  it('melempar error jika ada jadwal yang meal_period-nya belum dipilih', () => {
    const draft = makeValidDraft({
      services: [makeService({ meal_period: '' })],
    })

    expect(() => buildCreateOrderPayload(draft)).toThrow('Jadwal makan wajib dipilih')
  })
})
