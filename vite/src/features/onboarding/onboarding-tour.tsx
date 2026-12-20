import { type DestroyReason, type Driver, type DriveStep, driver } from 'driver.js'
import { useEffect, useRef } from 'react'
import { useAuthStore } from '@/features/auth/auth.store'
import { useOnboardingStore } from '@/features/onboarding/onboarding.store'
import { ONBOARDING_STEPS, resolveTourElement } from '@/features/onboarding/onboarding-steps'
import { getOnboardingStatus, setOnboardingStatus } from '@/features/onboarding/onboarding-storage'

const START_DELAY_MS = 400
const MOBILE_QUERY = '(max-width: 767px)'
const USER_DISMISS_REASONS = new Set<DestroyReason>(['close', 'escape', 'overlay'])

function isMobileViewport(): boolean {
  if (typeof window.matchMedia !== 'function') return window.innerWidth < 768
  return window.matchMedia(MOBILE_QUERY).matches
}

function buildSteps(isMobile: boolean): DriveStep[] {
  return ONBOARDING_STEPS.map((step) => {
    const element = resolveTourElement(step.target, isMobile)
    return {
      element,
      popover: {
        title: step.title,
        description: step.description,
        side: element ? (isMobile ? 'top' : 'right') : undefined,
        align: element ? 'center' : undefined,
      },
    }
  })
}

export function OnboardingTour() {
  const userId = useAuthStore((state) => state.user?.id ?? null)
  const startRequestId = useOnboardingStore((state) => state.startRequestId)
  const driverRef = useRef<Driver | null>(null)
  const autoStartedRef = useRef(false)
  const handledRequestRef = useRef(startRequestId)

  useEffect(() => {
    if (!userId) return

    const isRestart = startRequestId !== handledRequestRef.current
    const shouldAutoStart = !autoStartedRef.current && getOnboardingStatus(userId) === null
    if (!isRestart && !shouldAutoStart) return

    // Penanda baru diset saat timer jalan agar efek ganda StrictMode tidak membatalkan tur.
    const timer = window.setTimeout(() => {
      handledRequestRef.current = startRequestId
      autoStartedRef.current = true
      driverRef.current?.destroy()
      const instance = driver({
        steps: buildSteps(isMobileViewport()),
        showProgress: true,
        progressText: '{{current}} dari {{total}}',
        nextBtnText: 'Lanjut',
        prevBtnText: 'Sebelumnya',
        doneBtnText: 'Selesai',
        closeBtnLabel: 'Tutup tutorial',
        allowClose: true,
        overlayOpacity: 0.6,
        stagePadding: 6,
        stageRadius: 14,
        popoverOffset: 12,
        popoverClass: 'kartika-tour',
        smoothScroll: true,
        onPopoverRender: (popover, { driver: activeDriver }) => {
          const skip = document.createElement('button')
          skip.type = 'button'
          skip.className = 'kartika-tour-skip'
          skip.textContent = 'Lewati'
          skip.addEventListener('click', () => {
            setOnboardingStatus(userId, 'skipped')
            activeDriver.destroy()
          })
          popover.footer.prepend(skip)
        },
        onDestroyed: (_element, _step, opts) => {
          if (opts.reason === 'done') {
            setOnboardingStatus(userId, 'completed')
          } else if (opts.reason && USER_DISMISS_REASONS.has(opts.reason)) {
            setOnboardingStatus(userId, 'skipped')
          }
          driverRef.current = null
        },
      })
      driverRef.current = instance
      instance.drive()
    }, START_DELAY_MS)

    return () => window.clearTimeout(timer)
  }, [userId, startRequestId])

  useEffect(() => () => driverRef.current?.destroy(), [])

  return null
}
