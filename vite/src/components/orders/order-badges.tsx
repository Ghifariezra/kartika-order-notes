import { Info, MessageCircle, Moon, Store, Sun, Sunrise, Video } from 'lucide-react'
import type { MealPeriod } from '@/api/order-services'
import type { SourceChannel } from '@/api/orders'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const MEAL_STYLES: Record<
  MealPeriod,
  {
    label: string
    badgeClass: string
    icon: typeof Sunrise
  }
> = {
  pagi: {
    label: 'Pagi',
    badgeClass: 'border-meal-pagi/25 bg-meal-pagi-muted text-meal-pagi dark:border-meal-pagi/40',
    icon: Sunrise,
  },
  siang: {
    label: 'Siang',
    badgeClass:
      'border-meal-siang/25 bg-meal-siang-muted text-meal-siang dark:border-meal-siang/40',
    icon: Sun,
  },
  malam: {
    label: 'Malam',
    badgeClass:
      'border-meal-malam/25 bg-meal-malam-muted text-meal-malam dark:border-meal-malam/40',
    icon: Moon,
  },
}

export function MealPeriodBadge({ period, className }: { period: MealPeriod; className?: string }) {
  const config = MEAL_STYLES[period]
  const Icon = config.icon

  return (
    <Badge
      className={cn('gap-1.5 border px-2.5 py-0.5 font-semibold', config.badgeClass, className)}
      variant="outline"
    >
      <Icon aria-hidden="true" className="size-3.5" />
      <span>{config.label}</span>
    </Badge>
  )
}

const CHANNEL_CONFIG: Record<
  SourceChannel,
  {
    label: string
    icon: typeof MessageCircle
  }
> = {
  whatsapp: { label: 'WhatsApp', icon: MessageCircle },
  tiktok: { label: 'TikTok', icon: Video },
  langsung: { label: 'Langsung', icon: Store },
  lainnya: { label: 'Lainnya', icon: Info },
}

export function SourceChannelBadge({
  channel,
  className,
}: {
  channel: SourceChannel | null
  className?: string
}) {
  if (!channel) {
    return (
      <Badge className={cn('text-muted-foreground', className)} variant="outline">
        Sumber belum dicatat
      </Badge>
    )
  }

  const config = CHANNEL_CONFIG[channel]
  const Icon = config.icon

  return (
    <Badge className={cn('gap-1.5 px-2.5 py-0.5', className)} variant="secondary">
      <Icon aria-hidden="true" className="size-3" />
      <span>{config.label}</span>
    </Badge>
  )
}

export function MockupModeBanner({
  title = 'Mode Mockup Sementara',
  description,
}: {
  title?: string
  description: string
}) {
  return (
    <Alert className="border-warning/35 bg-warning-muted text-foreground">
      <Info aria-hidden="true" className="size-4 text-warning" />
      <AlertTitle className="text-sm font-semibold">{title}</AlertTitle>
      <AlertDescription className="text-pretty text-xs text-foreground/80">
        {description}
      </AlertDescription>
    </Alert>
  )
}
