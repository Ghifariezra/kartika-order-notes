import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getOnboardingStatus,
  ONBOARDING_STORAGE_PREFIX,
  resetOnboardingMemoryFallback,
  setOnboardingStatus,
} from '@/features/onboarding/onboarding-storage'

afterEach(() => {
  vi.restoreAllMocks()
  resetOnboardingMemoryFallback()
  localStorage.clear()
})

describe('onboarding storage', () => {
  it('round-trips status per user', () => {
    setOnboardingStatus('u1', 'completed')
    expect(getOnboardingStatus('u1')).toBe('completed')
    expect(getOnboardingStatus('u2')).toBeNull()
    expect(localStorage.getItem(`${ONBOARDING_STORAGE_PREFIX}u1`)).toBe('completed')
  })

  it('ignores unknown stored values', () => {
    localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}u1`, 'weird')
    expect(getOnboardingStatus('u1')).toBeNull()
  })

  it('falls back to in-memory status when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(getOnboardingStatus('u1')).toBeNull()
    expect(() => setOnboardingStatus('u1', 'skipped')).not.toThrow()
    expect(getOnboardingStatus('u1')).toBe('skipped')
    expect(getOnboardingStatus('u2')).toBeNull()
  })
})
