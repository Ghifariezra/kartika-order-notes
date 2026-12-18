import { useRegisterSW } from 'virtual:pwa-register/react'
import { useEffect, useRef, useState } from 'react'
import { PwaUpdatePrompt } from '@/features/pwa/pwa-update-prompt'
import { reloadPage } from '@/features/pwa/reload-page'

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * Mendaftarkan service worker dan menampilkan prompt saat versi baru siap.
 * Halaman hanya dimuat ulang setelah pengguna menekan "Muat ulang" di halaman
 * ini, juga saat versi baru diaktifkan dari jendela/tab lain, agar formulir
 * yang sedang diisi tidak hilang.
 */
export function PwaUpdater() {
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const reloadRequestedRef = useRef(false)
  const [activatedElsewhere, setActivatedElsewhere] = useState(false)

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      registrationRef.current = registration
    },
    onNeedReload() {
      if (reloadRequestedRef.current) reloadPage()
      else setActivatedElsewhere(true)
    },
  })

  useEffect(() => {
    const checkForUpdate = () => {
      const registration = registrationRef.current
      if (!registration) return
      if (registration.waiting) setNeedRefresh(true)
      if (navigator.onLine) registration.update().catch(() => {})
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkForUpdate()
    }
    const interval = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [setNeedRefresh])

  if (!needRefresh && !activatedElsewhere) return null

  const reload = () => {
    reloadRequestedRef.current = true
    if (!activatedElsewhere && registrationRef.current?.waiting) void updateServiceWorker(true)
    else reloadPage()
  }

  const dismiss = () => {
    setNeedRefresh(false)
    setActivatedElsewhere(false)
  }

  return (
    <PwaUpdatePrompt
      onDismiss={dismiss}
      onReload={reload}
      state={activatedElsewhere ? 'activated' : 'waiting'}
    />
  )
}
