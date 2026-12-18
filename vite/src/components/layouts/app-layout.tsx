import { CircleHelp, LogOut, UtensilsCrossed } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getNavigation, getPageSectionTitle, type NavItem } from '@/components/layouts/navigation'
import { Button, buttonVariants } from '@/components/ui/button'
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
import { OnboardingTour } from '@/features/onboarding/onboarding-tour'
import { RestartTourButton } from '@/features/onboarding/restart-tour-button'
import { cn } from '@/lib/utils'

function SidebarNavGroup({
  label,
  items,
  pathname,
}: {
  label: string
  items: NavItem[]
  pathname: string
}) {
  if (items.length === 0) return null
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const Icon = item.icon
            return (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton
                  className="h-10 text-[0.9375rem]"
                  data-tour={item.tour ?? undefined}
                  data-tour-scope="desktop"
                  isActive={item.isActive(pathname)}
                  render={<Link to={item.to} />}
                  tooltip={item.label}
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
  )
}

function MobileNavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon
  if (item.primary) {
    return (
      <Link
        aria-current={active ? 'page' : undefined}
        className="flex min-h-16 flex-col items-center justify-end gap-1 px-1 pb-1.5 text-xs font-semibold text-primary"
        data-tour={item.tour ?? undefined}
        data-tour-scope="mobile"
        to={item.to}
      >
        <span
          className={cn(
            '-mt-5 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition-transform active:scale-95',
            active && 'ring-primary/20',
          )}
        >
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <span className="truncate">{item.mobileLabel}</span>
      </Link>
    )
  }

  return (
    <Link
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-medium transition-colors',
        active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
      )}
      data-tour={item.tour ?? undefined}
      data-tour-scope="mobile"
      to={item.to}
    >
      <span
        className={cn(
          'grid h-8 w-12 place-items-center rounded-full transition-colors',
          active && 'bg-primary/12',
        )}
      >
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span className="truncate">{item.mobileLabel}</span>
    </Link>
  )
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

  const navigation = getNavigation(import.meta.env.DEV)
  const currentTitle = getPageSectionTitle(location.pathname, navigation)

  return (
    <SidebarProvider defaultOpen>
      <Sidebar className="hidden md:flex" collapsible="icon" variant="inset">
        <SidebarHeader className="p-4">
          <Link
            className="flex items-center gap-3 text-sidebar-foreground no-underline"
            to="/orders"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
              <UtensilsCrossed aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="block truncate text-[0.9375rem] font-bold">Masakan Kartika</span>
              <span className="block truncate text-xs text-muted-foreground">
                Catatan Pesanan Catering
              </span>
            </span>
          </Link>
        </SidebarHeader>

        <SidebarContent>
          <SidebarNavGroup
            items={navigation.filter((item) => item.group === 'operasional')}
            label="Operasional"
            pathname={location.pathname}
          />
          <SidebarNavGroup
            items={navigation.filter((item) => item.group === 'bantuan')}
            label="Bantuan"
            pathname={location.pathname}
          />
        </SidebarContent>

        <SidebarFooter className="gap-2 border-t p-3">
          <RestartTourButton
            className="w-full justify-start text-muted-foreground group-data-[collapsible=icon]:hidden"
            variant="ghost"
          />
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
              {(user?.full_name?.[0] ?? 'K').toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-medium">{user?.full_name ?? 'Pemilik'}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email ?? ''}</p>
            </div>
            <Button
              aria-label="Keluar dari akun"
              className="size-10"
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              size="icon"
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

      <SidebarInset className="min-h-dvh min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b bg-background/95 px-3 backdrop-blur md:h-16 md:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="hidden md:flex">
              <SidebarTrigger aria-label="Buka atau tutup sidebar" className="size-10" />
            </div>
            <Link
              className="flex min-w-0 items-center gap-2.5 text-foreground no-underline md:hidden"
              to="/orders"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                <UtensilsCrossed aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-bold">Masakan Kartika</span>
                <span className="block truncate text-xs text-muted-foreground">{currentTitle}</span>
              </span>
            </Link>
            <span className="hidden truncate text-base font-semibold text-foreground md:inline">
              {currentTitle}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Link
              aria-label="Buka panduan"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'icon' }),
                'size-11 rounded-full text-muted-foreground md:hidden',
              )}
              to="/guide"
            >
              <CircleHelp aria-hidden="true" className="size-5" />
            </Link>
            <Button
              aria-label="Keluar dari akun"
              className="size-11 rounded-full text-muted-foreground md:hidden"
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              size="icon"
              variant="ghost"
            >
              <LogOut aria-hidden="true" className="size-5" />
            </Button>
          </div>
        </header>

        {logoutError ? (
          <div className="px-4 pt-3 md:hidden">
            <p
              className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {logoutError}
            </p>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:px-8 md:py-8">
          <Outlet />
        </main>

        <nav
          aria-label="Navigasi utama ponsel"
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_-8px_rgb(0_0_0/0.12)] backdrop-blur md:hidden"
        >
          <div
            className="grid"
            style={{ gridTemplateColumns: `repeat(${navigation.length}, minmax(0, 1fr))` }}
          >
            {navigation.map((item) => (
              <MobileNavLink active={item.isActive(location.pathname)} item={item} key={item.to} />
            ))}
          </div>
        </nav>
      </SidebarInset>
      <OnboardingTour />
    </SidebarProvider>
  )
}
