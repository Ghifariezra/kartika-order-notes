import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

const STEPS = ['Tempel Chat', 'Periksa & Simpan'] as const

export function CreateStepper({ current }: { current: 1 | 2 | 'done' }) {
  return (
    <ol aria-label="Langkah pencatatan" className="grid grid-cols-2 gap-2">
      {STEPS.map((label, index) => {
        const stepNumber = index + 1
        const isDone = current === 'done' || stepNumber < (current as number)
        const isCurrent = current !== 'done' && stepNumber === current
        return (
          <li
            aria-current={isCurrent ? 'step' : undefined}
            className={cn(
              'flex min-w-0 items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-sm font-semibold',
              isCurrent && 'border-primary bg-primary/8 text-primary',
              isDone && 'border-success/30 bg-success-muted text-success',
              !isCurrent && !isDone && 'text-muted-foreground',
            )}
            key={label}
          >
            <span
              className={cn(
                'grid size-7 shrink-0 place-items-center rounded-full text-sm tabular-nums',
                isCurrent && 'bg-primary text-primary-foreground',
                isDone && 'bg-success text-white',
                !isCurrent && !isDone && 'bg-muted',
              )}
            >
              {isDone ? <Check aria-hidden="true" className="size-4" /> : stepNumber}
            </span>
            <span className="leading-tight">{label}</span>
          </li>
        )
      })}
    </ol>
  )
}
