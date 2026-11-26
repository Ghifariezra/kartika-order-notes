import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthStore } from '@/features/auth/auth.store'

function SessionLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <div aria-label="Memeriksa sesi" className="w-full max-w-sm space-y-3" role="status">
        <Skeleton className="mx-auto h-6 w-36" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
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
      <main className="grid min-h-screen place-items-center bg-background px-6">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Sesi belum dapat diverifikasi</CardTitle>
            <CardDescription>Periksa koneksi API lalu coba lagi.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="destructive">
              <AlertTitle>Verifikasi sesi gagal</AlertTitle>
              <AlertDescription>{error ?? 'Periksa koneksi API lalu coba lagi.'}</AlertDescription>
            </Alert>
            <Button onClick={() => void initialize()} type="button">
              Coba lagi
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
