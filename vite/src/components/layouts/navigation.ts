import {
  BarChart3,
  BookOpenText,
  ClipboardList,
  type LucideIcon,
  MessageSquarePlus,
  UsersRound,
} from 'lucide-react'

export type TourTarget = 'nav-create' | 'nav-orders' | 'nav-recap' | 'nav-guide'

export interface NavItem {
  to: string
  label: string
  mobileLabel: string
  icon: LucideIcon
  tour: TourTarget | null
  group: 'operasional' | 'bantuan'
  primary?: boolean
  devOnly?: boolean
  isActive: (pathname: string) => boolean
}

const NAVIGATION: NavItem[] = [
  {
    to: '/orders',
    label: 'Daftar Pesanan',
    mobileLabel: 'Pesanan',
    icon: ClipboardList,
    tour: 'nav-orders',
    group: 'operasional',
    isActive: (pathname) =>
      pathname === '/orders' || (pathname.startsWith('/orders/') && pathname !== '/orders/new'),
  },
  {
    to: '/orders/new',
    label: 'Catat Chat',
    mobileLabel: 'Catat',
    icon: MessageSquarePlus,
    tour: 'nav-create',
    group: 'operasional',
    primary: true,
    isActive: (pathname) => pathname === '/orders/new',
  },
  {
    to: '/recap',
    label: 'Rekap Bulanan',
    mobileLabel: 'Rekap',
    icon: BarChart3,
    tour: 'nav-recap',
    group: 'operasional',
    isActive: (pathname) => pathname === '/recap' || pathname.startsWith('/recap/'),
  },
  {
    to: '/guide',
    label: 'Panduan',
    mobileLabel: 'Panduan',
    icon: BookOpenText,
    tour: 'nav-guide',
    group: 'bantuan',
    isActive: (pathname) => pathname === '/guide',
  },
  {
    to: '/users',
    label: 'Pengguna',
    mobileLabel: 'Pengguna',
    icon: UsersRound,
    tour: null,
    group: 'bantuan',
    devOnly: true,
    isActive: (pathname) => pathname === '/users' || pathname.startsWith('/users/'),
  },
]

export function getNavigation(isDev: boolean): NavItem[] {
  return NAVIGATION.filter((item) => isDev || !item.devOnly)
}

export function getPageSectionTitle(pathname: string, items: NavItem[]): string {
  return items.find((item) => item.isActive(pathname))?.label ?? 'Masakan Kartika'
}
