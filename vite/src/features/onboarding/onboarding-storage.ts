export type OnboardingStatus = 'completed' | 'skipped'

export const ONBOARDING_STORAGE_PREFIX = 'kartika:onboarding:v1:'

export function getOnboardingStatus(userId: string): OnboardingStatus | null {
  try {
    const value = window.localStorage.getItem(`${ONBOARDING_STORAGE_PREFIX}${userId}`)
    return value === 'completed' || value === 'skipped' ? value : null
  } catch {
    return null
  }
}

export function setOnboardingStatus(userId: string, status: OnboardingStatus): void {
  try {
    window.localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}${userId}`, status)
  } catch {
    // Penyimpanan tidak tersedia (mis. mode privat); tur tetap berjalan tanpa diingat.
  }
}
