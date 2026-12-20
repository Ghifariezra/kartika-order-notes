import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export type PwaUpdateState = 'waiting' | 'activated'

const COPY: Record<PwaUpdateState, { title: string; body: string }> = {
  waiting: {
    title: 'Versi baru tersedia',
    body: 'Simpan dulu data yang sedang diisi, lalu muat ulang untuk memakai versi terbaru.',
  },
  activated: {
    title: 'Versi baru sudah aktif',
    body: 'Simpan dulu data yang sedang diisi, lalu muat ulang halaman ini.',
  },
}

interface PwaUpdatePromptProps {
  state: PwaUpdateState
  onReload: () => void
  onDismiss: () => void
}

/**
 * Di HP kartu ditaruh di atas (di bawah header) agar tidak menutupi tombol
 * simpan yang menempel di bawah maupun menu bawah. Di laptop di pojok kanan bawah.
 */
export function PwaUpdatePrompt({ state, onReload, onDismiss }: PwaUpdatePromptProps) {
  const copy = COPY[state]
  return (
    <div
      aria-live="polite"
      className="print-hidden fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top))] z-50 rounded-2xl border bg-card p-4 shadow-lg md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:w-96"
      data-slot="pwa-update-prompt"
      role="status"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <RefreshCw aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{copy.title}</p>
          <p className="text-sm text-muted-foreground">{copy.body}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button className="h-11 px-4" onClick={onDismiss} type="button" variant="ghost">
          Nanti
        </Button>
        <Button className="h-11 px-4" onClick={onReload} type="button">
          Muat ulang
        </Button>
      </div>
    </div>
  )
}
