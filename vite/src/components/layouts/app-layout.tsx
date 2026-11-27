import { ClipboardList, LogOut, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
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

const navigation = [
  { to: '/orders', label: 'Pesanan', icon: ClipboardList },
  { to: '/users', label: 'Pengguna', icon: UsersRound },
]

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

  return (
    <SidebarProvider defaultOpen>
      <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader className="p-4">
          <a
            className="flex items-center gap-3 text-sidebar-foreground no-underline"
            href="#/orders"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sidebar-primary text-base font-bold text-sidebar-primary-foreground">
              K
            </span>
            <span className="min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="block truncate text-sm font-semibold">Kartika Order Notes</span>
              <span className="block text-xs text-sidebar-foreground/70">Workspace</span>
            </span>
          </a>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Menu utama</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navigation.map((item) => {
                  const Icon = item.icon
                  const isActive =
                    location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)

                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        aria-label={item.label}
                        isActive={isActive}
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

        <SidebarFooter className="p-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-medium">{user?.full_name ?? 'Pengguna'}</p>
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
              <span className="sr-only">{isSigningOut ? 'Keluar...' : 'Keluar'}</span>
            </Button>
          </div>
          {logoutError ? (
            <p
              className="px-2 text-xs text-destructive group-data-[collapsible=icon]:hidden"
              role="alert"
            >
              {logoutError}
            </p>
          ) : null}
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between border-b bg-background/95 px-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <SidebarTrigger aria-label="Buka atau tutup sidebar" />
            <p className="truncate text-xs font-semibold tracking-[0.16em] text-muted-foreground">
              MASAKAN KARTIKA
            </p>
          </div>
          <span className="ml-3 shrink-0 text-xs text-muted-foreground">Catatan pesanan</span>
        </header>

        <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 md:px-8 md:py-9">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
