import { describe, expect, it } from 'vitest'
import { INT_MAX, isValidPortionCount } from '@/features/orders/order-validation'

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
