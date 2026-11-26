import { createHashRouter, Navigate } from 'react-router-dom'
import { GuestOnlyRoute, ProtectedRoute } from '@/components/auth/protected-route'
import { AppLayout } from '@/components/layouts/app-layout'
import { useAuthStore } from '@/features/auth/auth.store'
import { SignInPage, SignUpPage } from '@/features/auth/auth-pages'
import { OrderServicesPage } from '@/features/orders/order-services-page'
import { OrdersPage } from '@/features/orders/orders-page'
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
    <main className="grid min-h-screen place-items-center bg-background px-6 text-center">
      <div>
        <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground">404</p>
        <h1 className="mt-2 text-2xl font-semibold">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-muted-foreground">Alamat yang dibuka tidak tersedia.</p>
        <a
          className="mt-5 inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          href="#/"
        >
          Kembali ke awal
        </a>
      </div>
    </main>
  )
}

export const router = createHashRouter([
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
          { path: '/orders/:orderId/services', element: <OrderServicesPage /> },
          { path: '/users', element: <UsersPage /> },
          { path: '/users/new', element: <UserCreatePage /> },
          { path: '/users/:userId', element: <UserDetailPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
