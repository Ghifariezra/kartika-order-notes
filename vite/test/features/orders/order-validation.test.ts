import { describe, expect, it } from 'vitest'
import {
  INT_MAX,
  isValidCalendarDate,
  isValidMenuQuantity,
  isValidNonNegativeInt,
  isValidPortionCount,
} from '@/features/orders/order-validation'

describe('isValidPortionCount', () => {
  it.each([
    ['batas bawah valid (1)', 1, true],
    ['di bawah batas (0)', 0, false],
    ['negatif', -1, false],
    ['batas atas valid (INT_MAX)', INT_MAX, true],
    ['di atas batas (INT_MAX + 1)', INT_MAX + 1, false],
    ['desimal', 1.5, false],
    ['NaN', Number.NaN, false],
  ])('%s', (_label, value, expected) => {
    expect(isValidPortionCount(value)).toBe(expected)
  })
})

describe('isValidCalendarDate', () => {
  it.each([
    ['tanggal normal valid', '2026-12-15', true],
    ['tahun kabisat valid', '2024-02-29', true],
    ['bukan tahun kabisat (2026-02-29)', '2026-02-29', false],
    ['tanggal kalender tidak ada (2026-02-31)', '2026-02-31', false],
    ['April hanya sampai 30 (2026-04-31)', '2026-04-31', false],
    ['bulan di luar 1..12 (2026-13-01)', '2026-13-01', false],
    ['format salah (15-12-2026)', '15-12-2026', false],
    ['string kosong', '', false],
  ])('%s', (_label, value, expected) => {
    expect(isValidCalendarDate(value)).toBe(expected)
  })
})

describe('isValidNonNegativeInt', () => {
  it.each([
    ['nol valid', 0, true],
    ['integer positif valid', 35_000, true],
    ['negatif ditolak', -1, false],
    ['desimal ditolak', 1.5, false],
    ['NaN ditolak', Number.NaN, false],
    ['di atas MAX_SAFE_INTEGER ditolak', Number.MAX_SAFE_INTEGER + 1, false],
  ])('%s', (_label, value, expected) => {
    expect(isValidNonNegativeInt(value)).toBe(expected)
  })
})

describe('isValidMenuQuantity', () => {
  it.each([
    ['batas bawah (0.01)', 0.01, true],
    ['desimal 2 angka (1.25)', 1.25, true],
    ['batas atas (99999999.99)', 99_999_999.99, true],
    ['nol ditolak', 0, false],
    ['negatif ditolak', -1, false],
    ['lebih dari 2 desimal (1.001)', 1.001, false],
    ['melebihi batas atas (100000000)', 100_000_000, false],
  ])('%s', (_label, value, expected) => {
    expect(isValidMenuQuantity(value)).toBe(expected)
  })
})
