import { CircleHelp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { type GuideTab, guideHref } from '@/features/guide/guide-tabs'
import { cn } from '@/lib/utils'

export function HelpLink({ tab, className }: { tab: GuideTab; className?: string }) {
  return (
    <Link
      aria-label="Panduan halaman ini"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon' }),
        'size-11 shrink-0 rounded-full text-muted-foreground',
        className,
      )}
      title="Panduan halaman ini"
      to={guideHref(tab)}
    >
      <CircleHelp aria-hidden="true" className="size-5" />
    </Link>
  )
}
