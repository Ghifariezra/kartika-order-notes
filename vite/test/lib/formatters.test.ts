import { describe, expect, it } from 'vitest'
import {
  formatDateLongId,
  formatDateShortId,
  formatMonthLabelId,
  formatRupiah,
  getMealPeriodAccentClass,
  getServingStyleLabel,
  sortServicesChronologically,
} from '@/lib/formatters'

describe('formatRupiah', () => {
  it('memformat angka dan string numerik', () => {
    expect(formatRupiah(1500000)).toMatch(/^Rp\s?1\.500\.000$/)
    expect(formatRupiah('25000.00')).toMatch(/^Rp\s?25\.000$/)
  })

  it('memformat 0 (bukan dianggap kosong)', () => {
    expect(formatRupiah(0)).toMatch(/^Rp\s?0$/)
  })

  it.each([null, undefined, '', 'abc', Number.NaN, Number.POSITIVE_INFINITY])(
    'mengembalikan label kosong untuk %s',
    (value) => {
      expect(formatRupiah(value)).toBe('Belum ditentukan')
    },
  )

  it('mendukung label kosong custom', () => {
    expect(formatRupiah(null, '-')).toBe('-')
  })
})

describe('format tanggal', () => {
  it('formatDateLongId: tanggal-saja diparse lokal (tidak geser hari karena timezone)', () => {
    const text = formatDateLongId('2026-01-05')
    expect(text).toContain('Senin')
    expect(text).toContain('5 Januari 2026')
  })

  it('formatDateShortId', () => {
    const text = formatDateShortId('2026-03-09')
    expect(text).toContain('9')
    expect(text).toContain('2026')
    expect(text).toMatch(/Mar/)
  })

  it('mengembalikan input asli kalau tidak bisa diparse', () => {
    expect(formatDateLongId('bukan-tanggal')).toBe('bukan-tanggal')
    expect(formatDateShortId('bukan-tanggal')).toBe('bukan-tanggal')
  })

  it('formatMonthLabelId', () => {
    expect(formatMonthLabelId('2026-03')).toBe('Maret 2026')
    expect(formatMonthLabelId('2026-3')).toBe('2026-3')
  })
})

describe('label helper', () => {
  it('getServingStyleLabel', () => {
    expect(getServingStyleLabel('nasi_kotak')).toBe('Nasi Kotak')
    expect(getServingStyleLabel('prasmanan')).toBe('Prasmanan')
    expect(getServingStyleLabel(null)).toBe('Belum ditentukan')
    expect(getServingStyleLabel(undefined)).toBe('Belum ditentukan')
  })

  it('getMealPeriodAccentClass', () => {
    expect(getMealPeriodAccentClass('pagi')).toContain('border-l-meal-pagi')
    expect(getMealPeriodAccentClass('siang')).toContain('border-l-meal-siang')
    expect(getMealPeriodAccentClass('malam')).toContain('border-l-meal-malam')
  })
})

describe('sortServicesChronologically', () => {
  const svc = (id: string, service_date: string, meal_period: 'pagi' | 'siang' | 'malam') => ({
    id,
    service_date,
    meal_period,
  })

  it('urut tanggal, lalu pagi < siang < malam', () => {
    const sorted = sortServicesChronologically([
      svc('a', '2026-01-02', 'pagi'),
      svc('b', '2026-01-01', 'malam'),
      svc('c', '2026-01-01', 'pagi'),
      svc('d', '2026-01-01', 'siang'),
    ])

    expect(sorted.map((s) => s.id)).toEqual(['c', 'd', 'b', 'a'])
  })

  it('tie-breaker id secara numerik (2 sebelum 10)', () => {
    const sorted = sortServicesChronologically([
      svc('10', '2026-01-01', 'pagi'),
      svc('2', '2026-01-01', 'pagi'),
    ])

    expect(sorted.map((s) => s.id)).toEqual(['2', '10'])
  })

  it('tidak memutasi array input', () => {
    const input = [svc('b', '2026-01-02', 'pagi'), svc('a', '2026-01-01', 'pagi')]
    const snapshot = [...input]

    sortServicesChronologically(input)

    expect(input).toEqual(snapshot)
  })
})

describe('label helpers', () => {
  it('labels source channels including missing', async () => {
    const { getSourceChannelLabel, getMealPeriodLabel } = await import('@/lib/formatters')
    expect(getSourceChannelLabel(null)).toBe('Tidak disebutkan')
    expect(getSourceChannelLabel('tiktok')).toBe('TikTok')
    expect(getMealPeriodLabel('malam')).toBe('Malam')
  })
})
