export const INT_MAX = 2_147_483_647
export const MAX_MENU_QUANTITY = 99_999_999.99
export const MAX_ITEM_NAME_LENGTH = 180
export const MAX_QUANTITY_UNIT_LENGTH = 24
export const MAX_PACKAGE_NAME_LENGTH = 120
export const MAX_NOTES_LENGTH = 2000
export const MAX_EVENT_LABEL_LENGTH = 160
export const MAX_DELIVERY_ADDRESS_LENGTH = 500
export const MAX_RAW_CHAT_LENGTH = 8000

export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day
  )
}

export function isValidNonNegativeInt(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0
}

export function isValidPortionCount(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= INT_MAX
}

export function isValidMenuQuantity(value: number): boolean {
  if (!Number.isFinite(value) || value < 0.01 || value > MAX_MENU_QUANTITY) {
    return false
  }
  const roundedToCents = Number(value.toFixed(2))
  const tolerance = Number.EPSILON * Math.max(1, Math.abs(value)) * 4
  return Math.abs(value - roundedToCents) <= tolerance
}
