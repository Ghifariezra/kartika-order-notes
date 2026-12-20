import { RefreshCw } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthStore } from '@/features/auth/auth.store'
import { useDelayedFlag } from '@/lib/use-delayed-flag'

function SessionLoading() {
  const showSlowServerNotice = useDelayedFlag(true)

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6">
      <div aria-label="Memeriksa sesi" className="w-full max-w-sm space-y-3" role="status">
        <Skeleton className="mx-auto h-9 w-9 rounded-xl" />
        <Skeleton className="mx-auto h-5 w-40" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        {showSlowServerNotice ? (
          <p className="text-center text-xs text-muted-foreground">
            Server sedang menyala, mohon tunggu...
          </p>
        ) : null}
      </div>
    </main>
  )
}

export function ProtectedRoute() {
  const status = useAuthStore((state) => state.status)
  const error = useAuthStore((state) => state.error)
  const initialize = useAuthStore((state) => state.initialize)
  const location = useLocation()

  if (status === 'loading') return <SessionLoading />

  if (status === 'error') {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4 py-8">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-balance">Sesi belum dapat diverifikasi</CardTitle>
            <CardDescription className="text-pretty">
              Pastikan server backend aktif dan dapat dihubungi, lalu coba muat ulang.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="destructive">
              <AlertTitle>Koneksi API bermasalah</AlertTitle>
              <AlertDescription className="text-pretty">
                {error ?? 'Periksa koneksi API lalu coba lagi.'}
              </AlertDescription>
            </Alert>
            <Button
              className="h-11 w-full"
              onClick={() => void initialize()}
              size="lg"
              type="button"
            >
              <RefreshCw aria-hidden="true" />
              <span>Coba lagi</span>
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (status !== 'authenticated') {
    return (
      <Navigate
        to="/auth/sign-in"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}

export function GuestOnlyRoute() {
  const status = useAuthStore((state) => state.status)

  if (status === 'loading') return <SessionLoading />
  if (status === 'authenticated') return <Navigate to="/orders" replace />

  return <Outlet />
}
