import { act, render } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth/auth.store'
import { useOnboardingStore } from '@/features/onboarding/onboarding.store'
import { getOnboardingStatus, setOnboardingStatus } from '@/features/onboarding/onboarding-storage'
import { OnboardingTour } from '@/features/onboarding/onboarding-tour'

const fakeDriver = {
  drive: vi.fn(),
  destroy: vi.fn(),
  isActive: vi.fn(() => false),
}

vi.mock('driver.js', () => ({
  driver: vi.fn(() => fakeDriver),
}))

const { driver } = await import('driver.js')
const driverMock = vi.mocked(driver)

function lastConfig() {
  const calls = driverMock.mock.calls
  return calls[calls.length - 1]?.[0] as NonNullable<Parameters<typeof driver>[0]>
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  driverMock.mockClear()
  fakeDriver.drive.mockClear()
  fakeDriver.destroy.mockClear()
  useAuthStore.setState({
    status: 'authenticated',
    user: { id: 'u1', full_name: 'Budi', email: 'budi@example.com' } as never,
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('OnboardingTour', () => {
  it('auto-starts once for new user', () => {
    render(<OnboardingTour />)
    act(() => {
      vi.advanceTimersByTime(450)
    })
    expect(driverMock).toHaveBeenCalledTimes(1)
    const config = lastConfig()
    expect(config.progressText).toBe('{{current}} dari {{total}}')
    expect(config.nextBtnText).toBe('Lanjut')
    expect(config.prevBtnText).toBe('Sebelumnya')
    expect(config.doneBtnText).toBe('Selesai')
    expect(config.steps).toHaveLength(5)
    expect(fakeDriver.drive).toHaveBeenCalledTimes(1)
  })

  it('auto-starts under StrictMode double effects', () => {
    render(
      <StrictMode>
        <OnboardingTour />
      </StrictMode>,
    )
    act(() => {
      vi.advanceTimersByTime(450)
    })
    expect(fakeDriver.drive).toHaveBeenCalledTimes(1)
  })

  it('does not start when flag exists', () => {
    setOnboardingStatus('u1', 'skipped')
    render(<OnboardingTour />)
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(driverMock).not.toHaveBeenCalled()
  })

  it('marks completed when finishing last step', () => {
    render(<OnboardingTour />)
    act(() => {
      vi.advanceTimersByTime(450)
    })
    const config = lastConfig()
    config.onDestroyed?.(undefined, {}, { reason: 'done' } as never)
    expect(getOnboardingStatus('u1')).toBe('completed')
  })

  it.each(['close', 'escape', 'overlay'] as const)(
    'marks skipped when dismissed with reason %s',
    (reason) => {
      render(<OnboardingTour />)
      act(() => {
        vi.advanceTimersByTime(450)
      })
      lastConfig().onDestroyed?.(undefined, {}, { reason } as never)
      expect(getOnboardingStatus('u1')).toBe('skipped')
    },
  )

  it.each(['api', 'replaced'] as const)(
    'does not persist skipped when destroyed programmatically with reason %s',
    (reason) => {
      render(<OnboardingTour />)
      act(() => {
        vi.advanceTimersByTime(450)
      })
      lastConfig().onDestroyed?.(undefined, {}, { reason } as never)
      expect(getOnboardingStatus('u1')).toBeNull()
    },
  )

  it('keeps completed status when restarted tour is destroyed with reason api', () => {
    setOnboardingStatus('u1', 'completed')
    render(<OnboardingTour />)
    act(() => {
      useOnboardingStore.getState().requestStart()
    })
    act(() => {
      vi.advanceTimersByTime(450)
    })
    lastConfig().onDestroyed?.(undefined, {}, { reason: 'api' } as never)
    expect(getOnboardingStatus('u1')).toBe('completed')
  })

  it('adds a Lewati button that marks skipped and destroys the tour', () => {
    render(<OnboardingTour />)
    act(() => {
      vi.advanceTimersByTime(450)
    })
    const footer = document.createElement('div')
    const footerButtons = document.createElement('div')
    footer.append(footerButtons)
    lastConfig().onPopoverRender?.(
      { footer, footerButtons } as never,
      {
        driver: fakeDriver,
      } as never,
    )
    const skip = footer.querySelector('button')
    expect(skip?.textContent).toBe('Lewati')
    skip?.click()
    expect(getOnboardingStatus('u1')).toBe('skipped')
    expect(fakeDriver.destroy).toHaveBeenCalled()
  })

  it('restart request starts again', () => {
    setOnboardingStatus('u1', 'completed')
    render(<OnboardingTour />)
    act(() => {
      useOnboardingStore.getState().requestStart()
    })
    act(() => {
      vi.advanceTimersByTime(450)
    })
    expect(fakeDriver.drive).toHaveBeenCalledTimes(1)
  })
})
