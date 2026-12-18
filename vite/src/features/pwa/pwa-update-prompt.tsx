import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface PwaUpdatePromptProps {
  onReload: () => void
  onDismiss: () => void
}

export function PwaUpdatePrompt({ onReload, onDismiss }: PwaUpdatePromptProps) {
  return (
    <div
      aria-live="polite"
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 rounded-2xl border bg-card p-4 shadow-lg md:inset-x-auto md:right-6 md:bottom-6 md:w-96"
      data-slot="pwa-update-prompt"
      role="status"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <RefreshCw aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">Versi baru tersedia</p>
          <p className="text-sm text-muted-foreground">
            Muat ulang tampilan untuk memakai versi terbaru.
          </p>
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
