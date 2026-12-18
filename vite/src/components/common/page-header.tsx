import type { ReactNode } from 'react'
import { HelpLink } from '@/components/common/help-link'
import type { GuideTab } from '@/features/guide/guide-tabs'

interface PageHeaderProps {
  eyebrow?: string
  title: string
  description?: string
  helpTab?: GuideTab
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, helpTab, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-start gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          {eyebrow ? (
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">{eyebrow}</p>
          ) : null}
          <h1 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          {description ? (
            <p className="text-pretty text-sm text-muted-foreground sm:text-base">{description}</p>
          ) : null}
        </div>
        {helpTab ? <HelpLink className="-mt-1 -mr-2 md:hidden" tab={helpTab} /> : null}
      </div>
      {actions || helpTab ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center md:justify-end">
          {helpTab ? <HelpLink className="hidden md:inline-flex" tab={helpTab} /> : null}
          {actions}
        </div>
      ) : null}
    </header>
  )
}
