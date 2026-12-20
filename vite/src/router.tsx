import { createHashRouter, Link, Navigate, type RouteObject } from 'react-router-dom'
import { GuestOnlyRoute, ProtectedRoute } from '@/components/auth/protected-route'
import { AppLayout } from '@/components/layouts/app-layout'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/auth.store'
import { SignInPage, SignUpPage } from '@/features/auth/auth-pages'
import { GuidePage } from '@/features/guide/guide-page'
import { OrderCreatePage } from '@/features/orders/order-create-page'
import { OrderServicesPage } from '@/features/orders/order-services-page'
import { OrdersPage } from '@/features/orders/orders-page'
import { RecapPage } from '@/features/recap/recap-page'
import { RecapReportPage } from '@/features/recap/report/recap-report-page'
import { UserCreatePage } from '@/features/users/user-create-page'
import { UserDetailPage } from '@/features/users/user-detail-page'
import { UsersPage } from '@/features/users/users-page'

function HomeRedirect() {
  const status = useAuthStore((state) => state.status)
  if (status === 'loading' || status === 'error') return <Navigate to="/auth/sign-in" replace />
  return <Navigate to={status === 'authenticated' ? '/orders' : '/auth/sign-in'} replace />
}

function NotFoundPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 text-center">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase text-primary tabular-nums">404</p>
        <h1 className="text-balance text-2xl font-semibold">Halaman tidak ditemukan</h1>
        <p className="text-pretty text-sm text-muted-foreground">
          Alamat yang dibuka tidak tersedia di aplikasi Masakan Kartika.
        </p>
        <div className="pt-2">
          <Button className="h-11" nativeButton={false} render={<Link to="/" />} size="lg">
            Kembali ke awal
          </Button>
        </div>
      </div>
    </main>
  )
}

export function buildRoutes(isDev = import.meta.env.DEV): RouteObject[] {
  const userRoutes: RouteObject[] = isDev
    ? [
        { path: '/users', element: <UsersPage /> },
        { path: '/users/new', element: <UserCreatePage /> },
        { path: '/users/:userId', element: <UserDetailPage /> },
      ]
    : [
        { path: '/users', element: <Navigate to="/orders" replace /> },
        { path: '/users/new', element: <Navigate to="/orders" replace /> },
        { path: '/users/:userId', element: <Navigate to="/orders" replace /> },
      ]

  return [
    { path: '/', element: <HomeRedirect /> },
    {
      element: <GuestOnlyRoute />,
      children: [
        { path: '/auth/sign-in', element: <SignInPage /> },
        { path: '/auth/sign-up', element: <SignUpPage /> },
      ],
    },
    {
      element: <ProtectedRoute />,
      children: [
        {
          element: <AppLayout />,
          children: [
            { path: '/orders', element: <OrdersPage /> },
            { path: '/orders/new', element: <OrderCreatePage /> },
            { path: '/orders/:orderId/services', element: <OrderServicesPage /> },
            { path: '/recap', element: <RecapPage /> },
            { path: '/guide', element: <GuidePage /> },
            ...userRoutes,
          ],
        },
        { path: '/recap/report', element: <RecapReportPage /> },
      ],
    },
    { path: '*', element: <NotFoundPage /> },
  ]
}

export const router = createHashRouter(buildRoutes())
