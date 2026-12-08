export const INT_MAX = 2_147_483_647
export const MAX_MENU_QUANTITY = 99_999_999.99
export const MAX_ITEM_NAME_LENGTH = 180
export const MAX_QUANTITY_UNIT_LENGTH = 24
export const MAX_PACKAGE_NAME_LENGTH = 120
export const MAX_NOTES_LENGTH = 2000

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
