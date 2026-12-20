export type OnboardingStatus = 'completed' | 'skipped'

export const ONBOARDING_STORAGE_PREFIX = 'kartika:onboarding:v1:'

const memoryFallback = new Map<string, OnboardingStatus>()

export function resetOnboardingMemoryFallback(): void {
  memoryFallback.clear()
}

export function getOnboardingStatus(userId: string): OnboardingStatus | null {
  const key = `${ONBOARDING_STORAGE_PREFIX}${userId}`
  try {
    const value = window.localStorage.getItem(key)
    return value === 'completed' || value === 'skipped' ? value : null
  } catch {
    return memoryFallback.get(key) ?? null
  }
}

export function setOnboardingStatus(userId: string, status: OnboardingStatus): void {
  const key = `${ONBOARDING_STORAGE_PREFIX}${userId}`
  try {
    window.localStorage.setItem(key, status)
  } catch {
    // Penyimpanan tidak tersedia (mis. mode privat); simpan di memori selama sesi ini.
    memoryFallback.set(key, status)
  }
}
