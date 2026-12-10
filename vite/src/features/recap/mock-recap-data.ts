import type { MealPeriod, ServingStyle } from '@/api/order-services'
import type { SourceChannel } from '@/api/orders'

export interface RecapOrderPreview {
  id: string
  event_label: string
  earliest_date: string
  portion_count: number
  total_amount: number | null
  source_channel: SourceChannel
}

export interface MonthlyRecapMock {
  month: string
  orders: number
  portions: number
  nominal: number
  byMealPeriod: Record<MealPeriod, number>
  byServingStyle: Record<ServingStyle, number>
  byChannel: Record<SourceChannel, number>
  items: RecapOrderPreview[]
}

export const RECAP_MONTHS: MonthlyRecapMock[] = [
  {
    month: '2026-10',
    orders: 0,
    portions: 0,
    nominal: 0,
    byMealPeriod: { pagi: 0, siang: 0, malam: 0 },
    byServingStyle: { prasmanan: 0, nasi_kotak: 0, lainnya: 0 },
    byChannel: { whatsapp: 0, tiktok: 0, langsung: 0, lainnya: 0 },
    items: [],
  },
  {
    month: '2026-11',
    orders: 4,
    portions: 415,
    nominal: 13275000,
    byMealPeriod: { pagi: 80, siang: 245, malam: 90 },
    byServingStyle: { prasmanan: 295, nasi_kotak: 120, lainnya: 0 },
    byChannel: { whatsapp: 2, tiktok: 1, langsung: 1, lainnya: 0 },
    items: [
      {
        id: '84',
        event_label: 'Rapat Guru SMP Contoh',
        earliest_date: '2026-11-06',
        portion_count: 80,
        total_amount: 2400000,
        source_channel: 'whatsapp',
      },
      {
        id: '85',
        event_label: 'LDK Sekolah Contoh',
        earliest_date: '2026-11-14',
        portion_count: 180,
        total_amount: 5760000,
        source_channel: 'langsung',
      },
      {
        id: '86',
        event_label: 'Arisan Warga Blok C',
        earliest_date: '2026-11-20',
        portion_count: 65,
        total_amount: 2275000,
        source_channel: 'tiktok',
      },
      {
        id: '87',
        event_label: 'Kunjungan Komunitas',
        earliest_date: '2026-11-28',
        portion_count: 90,
        total_amount: 2840000,
        source_channel: 'whatsapp',
      },
    ],
  },
  {
    month: '2026-12',
    orders: 6,
    portions: 695,
    nominal: 22150000,
    byMealPeriod: { pagi: 185, siang: 330, malam: 180 },
    byServingStyle: { prasmanan: 485, nasi_kotak: 180, lainnya: 30 },
    byChannel: { whatsapp: 3, tiktok: 2, langsung: 1, lainnya: 0 },
    items: [
      {
        id: '91',
        event_label: 'Rapat Dinas Akhir Tahun',
        earliest_date: '2026-12-01',
        portion_count: 50,
        total_amount: 2500000,
        source_channel: 'whatsapp',
      },
      {
        id: '92',
        event_label: 'Pelatihan Guru 2 Hari',
        earliest_date: '2026-12-07',
        portion_count: 120,
        total_amount: 3600000,
        source_channel: 'tiktok',
      },
      {
        id: '93',
        event_label: 'Acara Keluarga Gunung Sindur',
        earliest_date: '2026-12-10',
        portion_count: 180,
        total_amount: 6700000,
        source_channel: 'langsung',
      },
      {
        id: '94',
        event_label: 'Seminar Sehari 3 Sesi',
        earliest_date: '2026-12-15',
        portion_count: 90,
        total_amount: 2400000,
        source_channel: 'tiktok',
      },
      {
        id: '95',
        event_label: 'Wisuda TK Contoh',
        earliest_date: '2026-12-19',
        portion_count: 150,
        total_amount: 4800000,
        source_channel: 'whatsapp',
      },
      {
        id: '96',
        event_label: 'Pertemuan Orang Tua Murid',
        earliest_date: '2026-12-22',
        portion_count: 105,
        total_amount: 2150000,
        source_channel: 'whatsapp',
      },
    ],
  },
  {
    month: '2027-01',
    orders: 2,
    portions: 110,
    nominal: 3450000,
    byMealPeriod: { pagi: 40, siang: 70, malam: 0 },
    byServingStyle: { prasmanan: 70, nasi_kotak: 40, lainnya: 0 },
    byChannel: { whatsapp: 2, tiktok: 0, langsung: 0, lainnya: 0 },
    items: [
      {
        id: '98',
        event_label: 'Rapat Kerja Awal Tahun',
        earliest_date: '2027-01-08',
        portion_count: 70,
        total_amount: 2450000,
        source_channel: 'whatsapp',
      },
      {
        id: '99',
        event_label: 'Sarapan Panitia Sekolah',
        earliest_date: '2027-01-15',
        portion_count: 40,
        total_amount: 1000000,
        source_channel: 'whatsapp',
      },
    ],
  },
]
