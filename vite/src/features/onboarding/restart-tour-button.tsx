import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOnboardingStore } from '@/features/onboarding/onboarding.store'
import { cn } from '@/lib/utils'

export function RestartTourButton({
  variant = 'outline',
  className,
}: {
  variant?: 'outline' | 'ghost' | 'secondary' | 'default'
  className?: string
}) {
  const requestStart = useOnboardingStore((state) => state.requestStart)
  return (
    <Button className={cn('h-11 gap-2 px-4', className)} onClick={requestStart} variant={variant}>
      <RotateCcw aria-hidden="true" />
      Ulangi Tutorial
    </Button>
  )
}
