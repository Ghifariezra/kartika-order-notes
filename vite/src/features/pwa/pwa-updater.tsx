import { useRegisterSW } from 'virtual:pwa-register/react'
import { PwaUpdatePrompt } from '@/features/pwa/pwa-update-prompt'

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * Mendaftarkan service worker dan menampilkan prompt saat versi baru siap.
 * Halaman tidak pernah dimuat ulang otomatis agar formulir yang sedang
 * diisi tidak hilang.
 */
export function PwaUpdater() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      setInterval(() => {
        if (navigator.onLine) void registration.update()
      }, UPDATE_CHECK_INTERVAL_MS)
    },
  })

  if (!needRefresh) return null

  return (
    <PwaUpdatePrompt
      onDismiss={() => setNeedRefresh(false)}
      onReload={() => void updateServiceWorker(true)}
    />
  )
}
