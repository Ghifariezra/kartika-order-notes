import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

const TONE_CLASSES = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success-muted text-success',
  info: 'bg-meal-siang-muted text-meal-siang',
} as const

interface StatCardProps {
  label: string
  value: string
  icon: LucideIcon
  tone?: keyof typeof TONE_CLASSES
  hint?: string
}

export function StatCard({ label, value, icon: Icon, tone = 'primary', hint }: StatCardProps) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
      <span
        className={cn('grid size-11 shrink-0 place-items-center rounded-xl', TONE_CLASSES[tone])}
      >
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="truncate text-xl font-bold tabular-nums sm:text-2xl">{value}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  )
}
