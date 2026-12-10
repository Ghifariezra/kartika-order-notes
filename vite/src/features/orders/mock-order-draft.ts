import type { MealPeriod, ServingStyle } from '@/api/order-services'
import type { SourceChannel } from '@/api/orders'
import { MEAL_PERIOD_ORDER } from '@/lib/formatters'
import {
  INT_MAX,
  isValidMenuQuantity,
  isValidPortionCount,
  MAX_ITEM_NAME_LENGTH,
  MAX_QUANTITY_UNIT_LENGTH,
} from './order-validation'

export interface DraftMenuItem {
  localId: string
  item_name: string
  quantity: string
  quantity_unit: string
  notes: string
}

export interface DraftOrderService {
  localId: string
  service_date: string
  meal_period: MealPeriod
  ready_time: string
  portion_count: string
  serving_style: ServingStyle | ''
  package_name: string
  unit_price: string
  service_amount: string
  notes: string
  menu_items: DraftMenuItem[]
}

export interface OrderDraft {
  event_label: string
  source_channel: SourceChannel | ''
  delivery_address: string
  total_amount: string
  notes: string
  services: DraftOrderService[]
}

export interface DraftValidationErrors {
  delivery_address?: string
  total_amount?: string
  services?: Record<
    string,
    {
      service_date?: string
      portion_count?: string
      ready_time?: string
      unit_price?: string
      service_amount?: string
      menu_items?: Record<string, string>
    }
  >
}

export interface ChatPreset {
  id: string
  label: string
  description: string
  sourceChannel: SourceChannel
  text: string
}

export interface SimulatedParseResponse {
  outcome: 'parsed' | 'needs_clarification'
  warnings: string[]
  draft: OrderDraft
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

export function createEmptyMenuItem(): DraftMenuItem {
  return {
    localId: uid('menu'),
    item_name: '',
    quantity: '',
    quantity_unit: '',
    notes: '',
  }
}

export function createEmptyServiceDraft(): DraftOrderService {
  return {
    localId: uid('svc'),
    service_date: '2026-12-18',
    meal_period: 'siang',
    ready_time: '',
    portion_count: '30',
    serving_style: '',
    package_name: '',
    unit_price: '',
    service_amount: '',
    notes: '',
    menu_items: [createEmptyMenuItem()],
  }
}

export function createEmptyOrderDraft(): OrderDraft {
  return {
    event_label: '',
    source_channel: 'whatsapp',
    delivery_address: '',
    total_amount: '',
    notes: '',
    services: [createEmptyServiceDraft()],
  }
}

export const CHAT_PRESETS: ChatPreset[] = [
  {
    id: 'urutan-terbalik',
    label: '3 Sesi Terbalik (Malam/Siang/Pagi)',
    description: 'Menunjukkan AI merapikan jadwal terbalik menjadi urut Pagi -> Siang -> Malam.',
    sourceChannel: 'whatsapp',
    text: [
      'Menu Kamis 17 Desember 2026, 90 porsi tiap waktu makan, prasmanan.',
      'Lokasi Wisma Contoh, Jl. Flamboyan No. 2.',
      '',
      'Makan malam (ready 18.00): pepes ikan, tumis kangkung, tahu goreng, sambal terasi',
      'Makan siang (ready 11.00): nasi putih, sup sayur, ayam goreng lengkuas, kerupuk',
      'Sarapan pagi (ready 06.00): lontong sayur, bakwan, kerupuk',
    ].join('\n'),
  },
  {
    id: 'multi-hari-nasi-kotak',
    label: 'Pelatihan 2 Hari (Nasi Kotak)',
    description: 'Contoh multi-hari dengan jam siap dan jenis penyajian nasi kotak.',
    sourceChannel: 'tiktok',
    text: [
      'Jadwal pelatihan guru SMA Contoh',
      'Senin 7 Des',
      '- Sarapan (ready 06.30): nasi uduk, ayam goreng, orek tempe - 40 box',
      '- Makan siang (ready 12.00): nasi putih, ikan bakar, tumis buncis, sambal - 40 box',
      'Selasa 8 Des',
      '- Makan siang (ready 12.00): nasi putih, gulai ayam, lalapan - 40 box',
      'Antar ke Gedung Serbaguna Contoh, Jl. Kenanga No. 5. Total 3.600.000',
    ].join('\n'),
  },
  {
    id: 'alamat-kosong',
    label: 'Chat Alamat Belum Ada',
    description: 'Menguji penanda field tidak pasti dan validasi kolom wajib alamat.',
    sourceChannel: 'whatsapp',
    text: 'Pesan 25 porsi nasi kotak Senin 21 Des siang ya, nasi putih, ayam goreng, sayur sop. Alamatnya nanti saya kabari.',
  },
]

function buildMenu(items: Array<{ name: string; qty?: string; unit?: string }>): DraftMenuItem[] {
  return items.map((item) => ({
    localId: uid('menu'),
    item_name: item.name,
    quantity: item.qty ?? '',
    quantity_unit: item.unit ?? '',
    notes: '',
  }))
}

export async function simulateParseOrderChat(
  rawChat: string,
  simulateFailure: boolean,
): Promise<SimulatedParseResponse> {
  await new Promise((resolve) => window.setTimeout(resolve, 650))

  if (simulateFailure) {
    throw new Error(
      'Layanan AI sedang tidak tersedia atau kuota habis. Silakan isi atau lanjutkan pengisian secara manual.',
    )
  }

  const normalized = rawChat.toLowerCase()

  if (normalized.includes('flamboyan') || normalized.includes('pepes ikan')) {
    const services: DraftOrderService[] = [
      {
        localId: uid('svc'),
        service_date: '2026-12-17',
        meal_period: 'pagi',
        ready_time: '06:00',
        portion_count: '90',
        serving_style: 'prasmanan',
        package_name: '',
        unit_price: '',
        service_amount: '',
        notes: '',
        menu_items: buildMenu([{ name: 'Lontong sayur' }, { name: 'Bakwan' }, { name: 'Kerupuk' }]),
      },
      {
        localId: uid('svc'),
        service_date: '2026-12-17',
        meal_period: 'siang',
        ready_time: '11:00',
        portion_count: '90',
        serving_style: 'prasmanan',
        package_name: '',
        unit_price: '',
        service_amount: '',
        notes: '',
        menu_items: buildMenu([
          { name: 'Nasi putih' },
          { name: 'Sup sayur' },
          { name: 'Ayam goreng lengkuas' },
          { name: 'Kerupuk' },
        ]),
      },
      {
        localId: uid('svc'),
        service_date: '2026-12-17',
        meal_period: 'malam',
        ready_time: '18:00',
        portion_count: '90',
        serving_style: 'prasmanan',
        package_name: '',
        unit_price: '',
        service_amount: '',
        notes: '',
        menu_items: buildMenu([
          { name: 'Pepes ikan' },
          { name: 'Tumis kangkung' },
          { name: 'Tahu goreng' },
          { name: 'Sambal terasi' },
        ]),
      },
    ]

    return {
      outcome: 'parsed',
      warnings: [
        'Total nominal belum tertulis di chat. Anda dapat mengisinya manual jika sudah disepakati.',
      ],
      draft: {
        event_label: 'Acara Wisma Contoh',
        source_channel: 'whatsapp',
        delivery_address: 'Wisma Contoh, Jl. Flamboyan No. 2',
        total_amount: '',
        notes: 'Urutan jadwal di chat sudah dirapikan otomatis menjadi Pagi, Siang, Malam.',
        services,
      },
    }
  }

  if (normalized.includes('pelatihan guru') || normalized.includes('kenanga')) {
    return {
      outcome: 'parsed',
      warnings: [],
      draft: {
        event_label: 'Pelatihan Guru SMA Contoh',
        source_channel: 'tiktok',
        delivery_address: 'Gedung Serbaguna Contoh, Jl. Kenanga No. 5',
        total_amount: '3600000',
        notes: '',
        services: [
          {
            localId: uid('svc'),
            service_date: '2026-12-07',
            meal_period: 'pagi',
            ready_time: '06:30',
            portion_count: '40',
            serving_style: 'nasi_kotak',
            package_name: '',
            unit_price: '30000',
            service_amount: '1200000',
            notes: '',
            menu_items: buildMenu([
              { name: 'Nasi uduk' },
              { name: 'Ayam goreng' },
              { name: 'Orek tempe' },
            ]),
          },
          {
            localId: uid('svc'),
            service_date: '2026-12-07',
            meal_period: 'siang',
            ready_time: '12:00',
            portion_count: '40',
            serving_style: 'nasi_kotak',
            package_name: '',
            unit_price: '30000',
            service_amount: '1200000',
            notes: '',
            menu_items: buildMenu([
              { name: 'Nasi putih' },
              { name: 'Ikan bakar' },
              { name: 'Tumis buncis' },
              { name: 'Sambal' },
            ]),
          },
          {
            localId: uid('svc'),
            service_date: '2026-12-08',
            meal_period: 'siang',
            ready_time: '12:00',
            portion_count: '40',
            serving_style: 'nasi_kotak',
            package_name: '',
            unit_price: '30000',
            service_amount: '1200000',
            notes: '',
            menu_items: buildMenu([
              { name: 'Nasi putih' },
              { name: 'Gulai ayam' },
              { name: 'Lalapan' },
            ]),
          },
        ],
      },
    }
  }

  if (normalized.includes('kabari') || normalized.includes('sayur sop')) {
    return {
      outcome: 'needs_clarification',
      warnings: [
        'Alamat pengiriman belum disebutkan di chat ("nanti saya kabari"). Wajib diisi sebelum menyimpan.',
        'Jam siap dan total nominal belum tertulis.',
      ],
      draft: {
        event_label: '',
        source_channel: 'whatsapp',
        delivery_address: '',
        total_amount: '',
        notes: '',
        services: [
          {
            localId: uid('svc'),
            service_date: '2026-12-21',
            meal_period: 'siang',
            ready_time: '',
            portion_count: '25',
            serving_style: 'nasi_kotak',
            package_name: '',
            unit_price: '',
            service_amount: '',
            notes: '',
            menu_items: buildMenu([
              { name: 'Nasi putih' },
              { name: 'Ayam goreng' },
              { name: 'Sayur sop' },
            ]),
          },
        ],
      },
    }
  }

  const portionMatch = rawChat.match(/(\d{1,4})\s*(porsi|pax|box|bks|orang)/i)
  const detectedPortion = portionMatch?.[1] ?? '50'
  const detectedStyle: ServingStyle | '' =
    normalized.includes('kotak') || normalized.includes('box')
      ? 'nasi_kotak'
      : normalized.includes('prasmanan')
        ? 'prasmanan'
        : ''
  const detectedPeriod: MealPeriod =
    normalized.includes('pagi') || normalized.includes('sarapan')
      ? 'pagi'
      : normalized.includes('malam')
        ? 'malam'
        : 'siang'

  return {
    outcome: 'parsed',
    warnings: [
      'Chat kustom dibaca dalam mode simulasi lokal. Mohon periksa tanggal, alamat, dan daftar menu.',
    ],
    draft: {
      event_label: '',
      source_channel: 'whatsapp',
      delivery_address: '',
      total_amount: '',
      notes: '',
      services: [
        {
          localId: uid('svc'),
          service_date: '2026-12-22',
          meal_period: detectedPeriod,
          ready_time: '',
          portion_count: detectedPortion,
          serving_style: detectedStyle,
          package_name: '',
          unit_price: '',
          service_amount: '',
          notes: '',
          menu_items: buildMenu([{ name: 'Nasi putih' }, { name: 'Lauk utama (periksa manual)' }]),
        },
      ],
    },
  }
}

export function validateOrderDraft(draft: OrderDraft): {
  isValid: boolean
  errors: DraftValidationErrors
} {
  const errors: DraftValidationErrors = {}

  if (!draft.delivery_address.trim()) {
    errors.delivery_address = 'Alamat pengiriman wajib diisi.'
  }

  if (draft.total_amount.trim()) {
    const parsedTotal = Number(draft.total_amount)
    if (!Number.isInteger(parsedTotal) || parsedTotal < 0) {
      errors.total_amount = 'Total nominal harus berupa bilangan bulat rupiah >= 0.'
    }
  }

  const serviceErrors: NonNullable<DraftValidationErrors['services']> = {}
  for (const service of draft.services) {
    const entryError: NonNullable<DraftValidationErrors['services']>[string] = {}

    if (!/^\d{4}-\d{2}-\d{2}$/.test(service.service_date)) {
      entryError.service_date = 'Tanggal layanan wajib diisi.'
    }

    const portions = Number(service.portion_count)
    if (!isValidPortionCount(portions)) {
      entryError.portion_count = `Jumlah porsi harus antara 1 sampai ${INT_MAX.toLocaleString('id-ID')}.`
    }

    if (service.ready_time.trim() && !/^([01]\d|2[0-3]):[0-5]\d$/.test(service.ready_time)) {
      entryError.ready_time = 'Format jam harus HH:MM.'
    }

    if (service.unit_price.trim()) {
      const unitPrice = Number(service.unit_price)
      if (!Number.isInteger(unitPrice) || unitPrice < 0) {
        entryError.unit_price = 'Harga/porsi harus bilangan bulat >= 0.'
      }
    }

    if (service.service_amount.trim()) {
      const amount = Number(service.service_amount)
      if (!Number.isInteger(amount) || amount < 0) {
        entryError.service_amount = 'Subtotal jadwal harus bilangan bulat >= 0.'
      }
    }

    const menuErrors: Record<string, string> = {}
    for (const item of service.menu_items) {
      const name = item.item_name.trim()
      if (!name) {
        menuErrors[item.localId] = 'Nama menu wajib diisi atau hapus baris ini.'
        continue
      }
      if (name.length > MAX_ITEM_NAME_LENGTH) {
        menuErrors[item.localId] = `Nama menu maksimal ${MAX_ITEM_NAME_LENGTH} karakter.`
        continue
      }
      if (item.quantity.trim()) {
        const qty = Number(item.quantity)
        if (!isValidMenuQuantity(qty)) {
          menuErrors[item.localId] =
            'Takaran harus antara 0,01 sampai 99.999.999,99 dengan maksimal 2 angka desimal.'
          continue
        }
      }
      if (item.quantity_unit.trim().length > MAX_QUANTITY_UNIT_LENGTH) {
        menuErrors[item.localId] = `Satuan maksimal ${MAX_QUANTITY_UNIT_LENGTH} karakter.`
      }
    }
    if (Object.keys(menuErrors).length > 0) {
      entryError.menu_items = menuErrors
    }

    if (Object.keys(entryError).length > 0) {
      serviceErrors[service.localId] = entryError
    }
  }

  if (Object.keys(serviceErrors).length > 0) {
    errors.services = serviceErrors
  }

  const isValid =
    !errors.delivery_address &&
    !errors.total_amount &&
    (!errors.services || Object.keys(errors.services).length === 0) &&
    draft.services.length > 0

  return { isValid, errors }
}

export function buildCreateOrderPayload(draft: OrderDraft) {
  const sortedServices = [...draft.services].sort((a, b) => {
    if (a.service_date !== b.service_date) {
      return a.service_date < b.service_date ? -1 : 1
    }
    return MEAL_PERIOD_ORDER[a.meal_period] - MEAL_PERIOD_ORDER[b.meal_period]
  })

  return {
    event_label: draft.event_label.trim() || null,
    source_channel: draft.source_channel || null,
    delivery_address: draft.delivery_address.trim(),
    total_amount: draft.total_amount.trim() ? Number(draft.total_amount) : null,
    notes: draft.notes.trim() || null,
    services: sortedServices.map((service) => ({
      service_date: service.service_date,
      meal_period: service.meal_period,
      ready_time: service.ready_time.trim() || null,
      portion_count: Number(service.portion_count),
      serving_style: service.serving_style || null,
      package_name: service.package_name.trim() || null,
      unit_price: service.unit_price.trim() ? Number(service.unit_price) : null,
      service_amount: service.service_amount.trim() ? Number(service.service_amount) : null,
      notes: service.notes.trim() || null,
      menu_items: service.menu_items.map((item, idx) => ({
        item_name: item.item_name.trim(),
        quantity: item.quantity.trim() ? Number(item.quantity) : null,
        quantity_unit: item.quantity_unit.trim() || null,
        sort_order: idx + 1,
        notes: item.notes.trim() || null,
      })),
    })),
  }
}
