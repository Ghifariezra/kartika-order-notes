import {
  BarChart3,
  ClipboardList,
  LogOut,
  MessageSquarePlus,
  UsersRound,
  UtensilsCrossed,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { useAuthStore } from '@/features/auth/auth.store'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  mobileLabel: string
  icon: typeof ClipboardList
  isActive: (pathname: string) => boolean
}

const navigation: NavItem[] = [
  {
    to: '/orders',
    label: 'Daftar Pesanan',
    mobileLabel: 'Pesanan',
    icon: ClipboardList,
    isActive: (pathname) =>
      pathname === '/orders' || (pathname.startsWith('/orders/') && pathname !== '/orders/new'),
  },
  {
    to: '/orders/new',
    label: 'Catat Chat',
    mobileLabel: 'Catat',
    icon: MessageSquarePlus,
    isActive: (pathname) => pathname === '/orders/new',
  },
  {
    to: '/recap',
    label: 'Rekap Bulanan',
    mobileLabel: 'Rekap',
    icon: BarChart3,
    isActive: (pathname) => pathname === '/recap' || pathname.startsWith('/recap/'),
  },
  {
    to: '/users',
    label: 'Pengguna',
    mobileLabel: 'Pengguna',
    icon: UsersRound,
    isActive: (pathname) => pathname === '/users' || pathname.startsWith('/users/'),
  },
]

function getPageSectionTitle(pathname: string): string {
  const matched = navigation.find((item) => item.isActive(pathname))
  return matched?.label ?? 'Workspace'
}

export function AppLayout() {
  const user = useAuthStore((state) => state.user)
  const signOut = useAuthStore((state) => state.signOut)
  const location = useLocation()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')
  const [isSigningOut, setIsSigningOut] = useState(false)

  async function handleSignOut() {
    setIsSigningOut(true)
    setLogoutError('')
    try {
      await signOut()
      navigate('/auth/sign-in', { replace: true })
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Gagal keluar dari aplikasi.')
    } finally {
      setIsSigningOut(false)
    }
  }

  const visibleNavigation = import.meta.env.DEV
    ? navigation
    : navigation.filter((item) => item.to !== '/users')
  const currentTitle = getPageSectionTitle(location.pathname)

  return (
    <SidebarProvider defaultOpen>
      <Sidebar className="hidden md:flex" collapsible="icon" variant="inset">
        <SidebarHeader className="p-4">
          <Link
            className="flex items-center gap-3 text-sidebar-foreground no-underline"
            to="/orders"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
              <UtensilsCrossed aria-hidden="true" className="size-4" />
            </span>
            <span className="min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="block truncate text-sm font-semibold">Masakan Kartika</span>
              <span className="block truncate text-xs text-muted-foreground">Order Notes</span>
            </span>
          </Link>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Operasional</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleNavigation.map((item) => {
                  const Icon = item.icon
                  const active = item.isActive(location.pathname)

                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        aria-label={item.label}
                        isActive={active}
                        onClick={() => navigate(item.to)}
                        title={item.label}
                      >
                        <Icon aria-hidden="true" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
              {(user?.full_name?.[0] ?? 'K').toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-medium">{user?.full_name ?? 'Pemilik'}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email ?? ''}</p>
            </div>
            <Button
              aria-label="Keluar dari akun"
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              size="icon-sm"
              title={isSigningOut ? 'Keluar...' : 'Keluar'}
              variant="ghost"
            >
              <LogOut aria-hidden="true" />
            </Button>
          </div>
          {logoutError ? (
            <p
              className="px-1 pt-1 text-xs text-destructive group-data-[collapsible=icon]:hidden"
              role="alert"
            >
              {logoutError}
            </p>
          ) : null}
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-h-dvh">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur md:h-16 md:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="hidden md:flex">
              <SidebarTrigger aria-label="Buka atau tutup sidebar" />
            </div>
            <Link
              className="flex items-center gap-2.5 text-foreground no-underline md:hidden"
              to="/orders"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                <UtensilsCrossed aria-hidden="true" className="size-4" />
              </span>
              <span className="truncate text-sm font-semibold">Masakan Kartika</span>
            </Link>
            <span className="hidden truncate text-sm font-semibold text-foreground md:inline">
              {currentTitle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Catatan Pesanan Catering
            </span>
            <Button
              aria-label="Keluar dari akun"
              className="md:hidden"
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              size="icon-sm"
              variant="ghost"
            >
              <LogOut aria-hidden="true" />
            </Button>
          </div>
        </header>

        {logoutError ? (
          <div className="px-4 pt-3 md:hidden">
            <p
              className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
              role="alert"
            >
              {logoutError}
            </p>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-24 md:px-8 md:py-8">
          <Outlet />
        </main>

        <nav
          aria-label="Navigasi utama ponsel"
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <div className={visibleNavigation.length === 4 ? 'grid grid-cols-4' : 'grid grid-cols-3'}>
            {visibleNavigation.map((item) => {
              const Icon = item.icon
              const active = item.isActive(location.pathname)

              return (
                <Link
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors',
                    active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                  )}
                  key={item.to}
                  to={item.to}
                >
                  <span
                    className={cn(
                      'grid h-7 w-11 place-items-center rounded-full transition-colors',
                      active ? 'bg-primary/12 text-primary' : '',
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="truncate">{item.mobileLabel}</span>
                </Link>
              )
            })}
          </div>
        </nav>
      </SidebarInset>
    </SidebarProvider>
  )
}
