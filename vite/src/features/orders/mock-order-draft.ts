import { ApiRequestError } from '@/api/client'
import type { MealPeriod, ServingStyle } from '@/api/order-services'
import type { CreateCateringOrderInput, SourceChannel } from '@/api/orders'
import type {
  ParseChatRequest,
  ParseChatResult,
  ParseChatSimulationMode,
  ParsedOrderDraft,
  ParsedOrderMenuItemDraft,
} from '@/api/parse-chat'
import { MEAL_PERIOD_ORDER } from '@/lib/formatters'
import {
  INT_MAX,
  isValidCalendarDate,
  isValidMenuQuantity,
  isValidNonNegativeInt,
  isValidPortionCount,
  MAX_DELIVERY_ADDRESS_LENGTH,
  MAX_EVENT_LABEL_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_PACKAGE_NAME_LENGTH,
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
  meal_period: MealPeriod | ''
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

export interface ServiceValidationErrors {
  service_date?: string
  meal_period?: string
  portion_count?: string
  ready_time?: string
  package_name?: string
  unit_price?: string
  service_amount?: string
  notes?: string
  menu_items?: Record<string, string>
}

export interface DraftValidationErrors {
  event_label?: string
  delivery_address?: string
  total_amount?: string
  notes?: string
  services_root?: string
  services?: Record<string, ServiceValidationErrors>
}

export interface ChatPreset {
  id: string
  label: string
  description: string
  sourceChannel: SourceChannel
  text: string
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
    description: 'Contoh multi-hari dengan jam siap, harga porsi, dan subtotal jadwal.',
    sourceChannel: 'tiktok',
    text: [
      'Jadwal pelatihan guru SMA Contoh',
      'Senin 7 Des',
      '- Sarapan (ready 06.30): nasi uduk, ayam goreng, orek tempe - 40 box @30rb',
      '- Makan siang (ready 12.00): nasi putih, ikan bakar, tumis buncis, sambal - 40 box @30rb',
      'Selasa 8 Des',
      '- Makan siang (ready 12.00): nasi putih, gulai ayam, lalapan - 40 box @30rb',
      'Antar ke Gedung Serbaguna Contoh, Jl. Kenanga No. 5. Total 3.600.000',
    ].join('\n'),
  },
  {
    id: 'jam-ambigu-alamat-kosong',
    label: 'Jam Ambigu & Alamat Kosong',
    description:
      'Menguji penanda uncertain_fields saat jam 3 sore ambigu dan alamat belum disebut.',
    sourceChannel: 'whatsapp',
    text: 'Pesan 25 porsi nasi kotak Senin 21 Des jam 3 sore ya, nasi putih, ayam goreng, sayur sop. Alamatnya nanti saya kabari.',
  },
  {
    id: 'butuh-klarifikasi',
    label: 'Chat Belum Jelas (Klarifikasi)',
    description:
      'Menguji outcome needs_clarification saat tanggal, porsi, dan alamat tidak tersedia.',
    sourceChannel: 'whatsapp',
    text: 'Halo pak, mau tanya catering buat acara sekolah bulan depan kira-kira bisa?',
  },
]

function buildMenuDraft(
  items: Array<{ name: string; qty?: number | null; unit?: string | null }>,
): ParsedOrderMenuItemDraft[] {
  return items.map((item, idx) => ({
    item_name: item.name,
    quantity: item.qty ?? null,
    quantity_unit: item.unit ?? null,
    sort_order: idx + 1,
    notes: null,
  }))
}

export async function simulateParseOrderChat(
  request: ParseChatRequest,
  simulationMode: ParseChatSimulationMode = 'normal',
): Promise<ParseChatResult> {
  await new Promise((resolve) => setTimeout(resolve, 550))

  if (simulationMode === 'service_unavailable') {
    throw new ApiRequestError(
      'Layanan AI sedang tidak aktif atau melewati batas waktu (503). Pesanan tetap dapat diisi dan disimpan melalui formulir manual.',
      503,
      'AI_SERVICE_UNAVAILABLE',
    )
  }

  if (simulationMode === 'quota_exceeded') {
    throw new ApiRequestError(
      'Kuota layanan AI sedang habis (429). Pesanan tetap dapat diisi dan disimpan melalui formulir manual.',
      429,
      'AI_QUOTA_EXCEEDED',
    )
  }

  if (simulationMode === 'rate_limited') {
    throw new ApiRequestError(
      'Terlalu banyak permintaan pembacaan chat dalam 1 menit (429). Tunggu sebentar sebelum mencoba lagi, atau isi formulir manual.',
      429,
      'RATE_LIMITED',
    )
  }

  const rawChat = request.raw_chat
  const normalized = rawChat.toLowerCase()
  const fallbackChannel = request.source_channel_hint ?? 'whatsapp'

  if (
    normalized.includes('tanya catering') ||
    (normalized.includes('kira-kira bisa') && !/\d/.test(rawChat))
  ) {
    return {
      outcome: 'needs_clarification',
      uncertain_fields: [],
      warnings: [
        'Chat belum menyebutkan tanggal layanan, jadwal makan, jumlah porsi, maupun lokasi pengiriman. Lengkapi teks chat atau isi formulir manual.',
      ],
      draft: null,
    }
  }

  if (normalized.includes('flamboyan') || normalized.includes('pepes ikan')) {
    return {
      outcome: 'parsed',
      uncertain_fields: ['total_amount'],
      warnings: [
        'Total nominal belum tertulis di chat. Anda dapat mengisinya manual jika sudah disepakati.',
      ],
      draft: {
        event_label: 'Acara Wisma Contoh',
        source_channel: fallbackChannel,
        delivery_address: 'Wisma Contoh, Jl. Flamboyan No. 2',
        total_amount: null,
        notes: 'Urutan jadwal di chat sudah dirapikan otomatis menjadi Pagi, Siang, Malam.',
        services: [
          {
            service_date: '2026-12-17',
            meal_period: 'pagi',
            ready_time: '06:00',
            portion_count: 90,
            serving_style: 'prasmanan',
            package_name: null,
            unit_price: null,
            service_amount: null,
            notes: null,
            menu_items: buildMenuDraft([
              { name: 'Lontong sayur' },
              { name: 'Bakwan' },
              { name: 'Kerupuk' },
            ]),
          },
          {
            service_date: '2026-12-17',
            meal_period: 'siang',
            ready_time: '11:00',
            portion_count: 90,
            serving_style: 'prasmanan',
            package_name: null,
            unit_price: null,
            service_amount: null,
            notes: null,
            menu_items: buildMenuDraft([
              { name: 'Nasi putih' },
              { name: 'Sup sayur' },
              { name: 'Ayam goreng lengkuas' },
              { name: 'Kerupuk' },
            ]),
          },
          {
            service_date: '2026-12-17',
            meal_period: 'malam',
            ready_time: '18:00',
            portion_count: 90,
            serving_style: 'prasmanan',
            package_name: null,
            unit_price: null,
            service_amount: null,
            notes: null,
            menu_items: buildMenuDraft([
              { name: 'Pepes ikan' },
              { name: 'Tumis kangkung' },
              { name: 'Tahu goreng' },
              { name: 'Sambal terasi' },
            ]),
          },
        ],
      },
    }
  }

  if (normalized.includes('pelatihan guru') || normalized.includes('kenanga')) {
    return {
      outcome: 'parsed',
      uncertain_fields: [],
      warnings: [],
      draft: {
        event_label: 'Pelatihan Guru SMA Contoh',
        source_channel: 'tiktok',
        delivery_address: 'Gedung Serbaguna Contoh, Jl. Kenanga No. 5',
        total_amount: 3_600_000,
        notes: null,
        services: [
          {
            service_date: '2026-12-07',
            meal_period: 'pagi',
            ready_time: '06:30',
            portion_count: 40,
            serving_style: 'nasi_kotak',
            package_name: null,
            unit_price: 30_000,
            service_amount: 1_200_000,
            notes: null,
            menu_items: buildMenuDraft([
              { name: 'Nasi uduk' },
              { name: 'Ayam goreng' },
              { name: 'Orek tempe' },
            ]),
          },
          {
            service_date: '2026-12-07',
            meal_period: 'siang',
            ready_time: '12:00',
            portion_count: 40,
            serving_style: 'nasi_kotak',
            package_name: null,
            unit_price: 30_000,
            service_amount: 1_200_000,
            notes: null,
            menu_items: buildMenuDraft([
              { name: 'Nasi putih' },
              { name: 'Ikan bakar' },
              { name: 'Tumis buncis' },
              { name: 'Sambal' },
            ]),
          },
          {
            service_date: '2026-12-08',
            meal_period: 'siang',
            ready_time: '12:00',
            portion_count: 40,
            serving_style: 'nasi_kotak',
            package_name: null,
            unit_price: 30_000,
            service_amount: 1_200_000,
            notes: null,
            menu_items: buildMenuDraft([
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
      outcome: 'parsed',
      uncertain_fields: ['delivery_address', 'services[0].meal_period'],
      warnings: [
        'Alamat pengiriman belum disebutkan di chat ("nanti saya kabari"). Mohon isi manual sebelum menyimpan.',
        'Jam 15:00 (jam 3 sore) bisa termasuk makan siang atau malam — mohon pilih jadwal makan yang sesuai.',
      ],
      draft: {
        event_label: null,
        source_channel: fallbackChannel,
        delivery_address: null,
        total_amount: null,
        notes: null,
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
            menu_items: buildMenuDraft([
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
  const detectedPortion = portionMatch?.[1] ? Number(portionMatch[1]) : 50
  const detectedStyle: ServingStyle | null =
    normalized.includes('kotak') || normalized.includes('box')
      ? 'nasi_kotak'
      : normalized.includes('prasmanan')
        ? 'prasmanan'
        : null
  const detectedPeriod: MealPeriod | null =
    normalized.includes('pagi') || normalized.includes('sarapan')
      ? 'pagi'
      : normalized.includes('malam')
        ? 'malam'
        : normalized.includes('siang')
          ? 'siang'
          : null

  const uncertainFields = ['delivery_address']
  if (!detectedPeriod) {
    uncertainFields.push('services[0].meal_period')
  }

  return {
    outcome: 'parsed',
    uncertain_fields: uncertainFields,
    warnings: [
      'Chat kustom dibaca dalam mode simulasi dummy lokal. Mohon periksa alamat, tanggal, jadwal makan, dan daftar menu sebelum menyimpan.',
    ],
    draft: {
      event_label: null,
      source_channel: fallbackChannel,
      delivery_address: null,
      total_amount: null,
      notes: null,
      services: [
        {
          service_date: '2026-12-22',
          meal_period: detectedPeriod,
          ready_time: null,
          portion_count: detectedPortion,
          serving_style: detectedStyle,
          package_name: null,
          unit_price: null,
          service_amount: null,
          notes: null,
          menu_items: buildMenuDraft([
            { name: 'Nasi putih' },
            { name: 'Lauk utama (periksa manual)' },
          ]),
        },
      ],
    },
  }
}

export function hydrateParsedDraft(
  parsed: ParsedOrderDraft,
  uncertainFields: string[],
): { draft: OrderDraft; uncertainKeys: Set<string> } {
  const services: DraftOrderService[] =
    parsed.services.length > 0
      ? parsed.services.map((service) => ({
          localId: uid('svc'),
          service_date: service.service_date ?? '',
          meal_period: service.meal_period ?? '',
          ready_time: service.ready_time ?? '',
          portion_count: service.portion_count === null ? '' : String(service.portion_count),
          serving_style: service.serving_style ?? '',
          package_name: service.package_name ?? '',
          unit_price: service.unit_price === null ? '' : String(service.unit_price),
          service_amount: service.service_amount === null ? '' : String(service.service_amount),
          notes: service.notes ?? '',
          menu_items: service.menu_items.map((item) => ({
            localId: uid('menu'),
            item_name: item.item_name,
            quantity: item.quantity === null ? '' : String(item.quantity),
            quantity_unit: item.quantity_unit ?? '',
            notes: item.notes ?? '',
          })),
        }))
      : [createEmptyServiceDraft()]

  const draft: OrderDraft = {
    event_label: parsed.event_label ?? '',
    source_channel: parsed.source_channel ?? '',
    delivery_address: parsed.delivery_address ?? '',
    total_amount: parsed.total_amount === null ? '' : String(parsed.total_amount),
    notes: parsed.notes ?? '',
    services,
  }

  const uncertainKeys = new Set<string>()
  const headerFields = new Set([
    'event_label',
    'source_channel',
    'delivery_address',
    'total_amount',
    'notes',
  ])

  for (const path of uncertainFields) {
    if (headerFields.has(path)) {
      uncertainKeys.add(path)
      continue
    }

    const menuMatch = path.match(
      /^services\[(\d+)\]\.menu_items\[(\d+)\]\.(item_name|quantity|quantity_unit|notes)$/,
    )
    if (menuMatch) {
      const sIndex = Number(menuMatch[1])
      const mIndex = Number(menuMatch[2])
      const field = menuMatch[3]
      const menuItem = services[sIndex]?.menu_items[mIndex]
      if (menuItem) {
        uncertainKeys.add(`menu:${menuItem.localId}:${field}`)
      }
      continue
    }

    const serviceMatch = path.match(
      /^services\[(\d+)\]\.(service_date|meal_period|ready_time|portion_count|serving_style|package_name|unit_price|service_amount|notes)$/,
    )
    if (serviceMatch) {
      const sIndex = Number(serviceMatch[1])
      const field = serviceMatch[2]
      const svc = services[sIndex]
      if (svc) {
        uncertainKeys.add(`service:${svc.localId}:${field}`)
      }
    }
  }

  return { draft, uncertainKeys }
}

export function computeServiceSubtotal(portionCount: string, unitPrice: string): number | null {
  const trimmedPortion = portionCount.trim()
  const trimmedPrice = unitPrice.trim()
  if (!trimmedPortion || !trimmedPrice) return null
  const portions = Number(trimmedPortion)
  const price = Number(trimmedPrice)
  if (!isValidPortionCount(portions) || !isValidNonNegativeInt(price)) return null
  const product = portions * price
  return Number.isSafeInteger(product) ? product : null
}

export function computeOrderTotalFromServices(services: DraftOrderService[]): number | null {
  if (services.length === 0) return null
  let sum = 0
  for (const service of services) {
    const raw = service.service_amount.trim()
    if (!raw) return null
    const amount = Number(raw)
    if (!isValidNonNegativeInt(amount)) return null
    sum += amount
  }
  return Number.isSafeInteger(sum) ? sum : null
}

export function validateOrderDraft(draft: OrderDraft): {
  isValid: boolean
  errors: DraftValidationErrors
} {
  const errors: DraftValidationErrors = {}

  const trimmedEvent = draft.event_label.trim()
  if (trimmedEvent.length > MAX_EVENT_LABEL_LENGTH) {
    errors.event_label = `Label acara maksimal ${MAX_EVENT_LABEL_LENGTH} karakter.`
  }

  const trimmedAddress = draft.delivery_address.trim()
  if (!trimmedAddress) {
    errors.delivery_address = 'Alamat pengiriman wajib diisi.'
  } else if (trimmedAddress.length > MAX_DELIVERY_ADDRESS_LENGTH) {
    errors.delivery_address = `Alamat pengiriman maksimal ${MAX_DELIVERY_ADDRESS_LENGTH} karakter.`
  }

  if (draft.total_amount.trim()) {
    const parsedTotal = Number(draft.total_amount)
    if (!isValidNonNegativeInt(parsedTotal)) {
      errors.total_amount = 'Total nominal harus berupa bilangan bulat rupiah >= 0.'
    }
  }

  if (draft.notes.trim().length > MAX_NOTES_LENGTH) {
    errors.notes = `Catatan pesanan maksimal ${MAX_NOTES_LENGTH} karakter.`
  }

  if (draft.services.length === 0) {
    errors.services_root = 'Pesanan wajib memiliki minimal satu jadwal makan.'
  }

  const serviceErrors: Record<string, ServiceValidationErrors> = {}
  for (const service of draft.services) {
    const entryError: ServiceValidationErrors = {}

    if (!isValidCalendarDate(service.service_date)) {
      entryError.service_date = 'Tanggal layanan harus tanggal kalender valid (YYYY-MM-DD).'
    }

    if (
      service.meal_period !== 'pagi' &&
      service.meal_period !== 'siang' &&
      service.meal_period !== 'malam'
    ) {
      entryError.meal_period = 'Jadwal makan wajib dipilih (Pagi, Siang, atau Malam).'
    }

    const portions = Number(service.portion_count)
    if (!isValidPortionCount(portions)) {
      entryError.portion_count = `Jumlah porsi harus antara 1 sampai ${INT_MAX.toLocaleString('id-ID')}.`
    }

    if (service.ready_time.trim() && !/^([01]\d|2[0-3]):[0-5]\d$/.test(service.ready_time)) {
      entryError.ready_time = 'Format jam harus HH:MM (00:00-23:59).'
    }

    if (service.package_name.trim().length > MAX_PACKAGE_NAME_LENGTH) {
      entryError.package_name = `Nama paket maksimal ${MAX_PACKAGE_NAME_LENGTH} karakter.`
    }

    if (service.unit_price.trim()) {
      const unitPrice = Number(service.unit_price)
      if (!isValidNonNegativeInt(unitPrice)) {
        entryError.unit_price = 'Harga/porsi harus bilangan bulat >= 0.'
      }
    }

    if (service.service_amount.trim()) {
      const amount = Number(service.service_amount)
      if (!isValidNonNegativeInt(amount)) {
        entryError.service_amount = 'Subtotal jadwal harus bilangan bulat >= 0.'
      }
    }

    if (service.notes.trim().length > MAX_NOTES_LENGTH) {
      entryError.notes = `Catatan jadwal maksimal ${MAX_NOTES_LENGTH} karakter.`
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
        continue
      }
      if (item.notes.trim().length > MAX_NOTES_LENGTH) {
        menuErrors[item.localId] = `Catatan menu maksimal ${MAX_NOTES_LENGTH} karakter.`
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
    !errors.event_label &&
    !errors.delivery_address &&
    !errors.total_amount &&
    !errors.notes &&
    !errors.services_root &&
    (!errors.services || Object.keys(errors.services).length === 0)

  return { isValid, errors }
}

export function buildCreateOrderPayload(draft: OrderDraft): CreateCateringOrderInput {
  const sortedServices = [...draft.services].sort((a, b) => {
    if (a.service_date !== b.service_date) {
      return a.service_date < b.service_date ? -1 : 1
    }
    const orderA = a.meal_period ? MEAL_PERIOD_ORDER[a.meal_period] : 99
    const orderB = b.meal_period ? MEAL_PERIOD_ORDER[b.meal_period] : 99
    return orderA - orderB
  })

  return {
    event_label: draft.event_label.trim() || null,
    source_channel: draft.source_channel || null,
    delivery_address: draft.delivery_address.trim(),
    total_amount: draft.total_amount.trim() ? Number(draft.total_amount) : null,
    notes: draft.notes.trim() || null,
    services: sortedServices.map((service) => {
      if (
        service.meal_period !== 'pagi' &&
        service.meal_period !== 'siang' &&
        service.meal_period !== 'malam'
      ) {
        throw new Error('Jadwal makan wajib dipilih sebelum membuat payload.')
      }

      return {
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
      }
    }),
  }
}
