import type { TourTarget } from '@/components/layouts/navigation'

export interface OnboardingStep {
  target: TourTarget | null
  title: string
  description: string
}

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    target: null,
    title: 'Selamat datang di Catatan Pesanan Masakan Kartika',
    description:
      'Aplikasi ini menggantikan buku catatan dapur: pesanan dari chat dicatat rapi, jadwal Pagi, Siang, dan Malam tidak tertukar, dan rekap bulanan dihitung otomatis. Mari kenali menunya.',
  },
  {
    target: 'nav-create',
    title: 'Catat Chat',
    description:
      'Tempel chat pesanan dari WhatsApp atau TikTok, AI akan membacanya menjadi formulir. Periksa, perbaiki bila perlu, lalu simpan. Bisa juga isi manual.',
  },
  {
    target: 'nav-orders',
    title: 'Daftar Pesanan',
    description:
      'Semua pesanan tersimpan di sini, urut tanggal dan Pagi → Siang → Malam. Cari pesanan dan kelola jadwal makan dari sini.',
  },
  {
    target: 'nav-recap',
    title: 'Rekap Bulanan',
    description:
      'Lihat jumlah pesanan, total porsi, dan total nominal per bulan. Laporan bisa diunduh sebagai PDF, CSV, atau Excel.',
  },
  {
    target: 'nav-guide',
    title: 'Panduan',
    description:
      'Butuh bantuan? Buka Panduan untuk langkah lengkap tiap fitur. Tutorial ini bisa diputar ulang dari sana kapan saja.',
  },
]

export function resolveTourElement(
  target: TourTarget | null,
  isMobile: boolean,
  root: ParentNode = document,
): Element | undefined {
  if (!target) return undefined
  const scope = isMobile ? 'mobile' : 'desktop'
  const element = root.querySelector(`[data-tour="${target}"][data-tour-scope="${scope}"]`)
  if (!element || element.getClientRects().length === 0) return undefined
  return element
}
