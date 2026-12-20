import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth/auth.store'
import { buildRoutes } from '@/router'

vi.mock('@/components/layouts/app-layout', async () => {
  const { Outlet } = await import('react-router-dom')
  return { AppLayout: () => <Outlet /> }
})
vi.mock('@/features/guide/guide-page', () => ({ GuidePage: () => <p>Halaman guide</p> }))
vi.mock('@/features/orders/orders-page', () => ({ OrdersPage: () => <p>Halaman orders</p> }))
vi.mock('@/features/recap/report/recap-report-page', () => ({
  RecapReportPage: () => <p>Halaman report</p>,
}))
vi.mock('@/features/users/users-page', () => ({ UsersPage: () => <p>Halaman users</p> }))
vi.mock('@/features/users/user-create-page', () => ({
  UserCreatePage: () => <p>Halaman user create</p>,
}))
vi.mock('@/features/users/user-detail-page', () => ({
  UserDetailPage: () => <p>Halaman user detail</p>,
}))

const initialState = useAuthStore.getState()

beforeEach(() => {
  useAuthStore.setState({ ...initialState, status: 'authenticated' }, true)
})

afterEach(cleanup)

describe('buildRoutes', () => {
  it.each(['/users', '/users/new', '/users/42'])(
    'mengarahkan %s ke /orders saat mode production',
    async (path) => {
      const memoryRouter = createMemoryRouter(buildRoutes(false), { initialEntries: [path] })
      render(<RouterProvider router={memoryRouter} />)

      expect(await screen.findByText('Halaman orders')).toBeInTheDocument()
      expect(memoryRouter.state.location.pathname).toBe('/orders')
    },
  )

  it('tetap mengizinkan route /users saat mode dev', async () => {
    const memoryRouter = createMemoryRouter(buildRoutes(true), { initialEntries: ['/users'] })
    render(<RouterProvider router={memoryRouter} />)

    expect(await screen.findByText('Halaman users')).toBeInTheDocument()
    expect(memoryRouter.state.location.pathname).toBe('/users')
  })

  it('tetap mengizinkan route /guide dan /recap/report', async () => {
    const guideRouter = createMemoryRouter(buildRoutes(false), { initialEntries: ['/guide'] })
    const { unmount } = render(<RouterProvider router={guideRouter} />)
    expect(await screen.findByText('Halaman guide')).toBeInTheDocument()
    unmount()

    const reportRouter = createMemoryRouter(buildRoutes(false), {
      initialEntries: ['/recap/report'],
    })
    render(<RouterProvider router={reportRouter} />)
    expect(await screen.findByText('Halaman report')).toBeInTheDocument()
  })
})
