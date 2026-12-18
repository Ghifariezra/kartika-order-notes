import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppLayout } from '@/components/layouts/app-layout'
import { getNavigation } from '@/components/layouts/navigation'
import { useAuthStore } from '@/features/auth/auth.store'

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
  }
})

beforeEach(() => {
  useAuthStore.setState({
    status: 'authenticated',
    user: {
      id: 'u1',
      full_name: 'Budi Santoso',
      email: 'budi@example.com',
    } as never,
  })
})

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={['/orders']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route element={<p>Isi halaman</p>} path="/orders" />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('AppLayout', () => {
  it('shows Panduan in sidebar and bottom nav', () => {
    renderLayout()
    const mobileNav = screen.getByRole('navigation', { name: 'Navigasi utama ponsel' })
    expect(within(mobileNav).getByRole('link', { name: /Panduan/ })).toHaveAttribute(
      'href',
      '/guide',
    )
    expect(screen.getAllByText('Panduan').length).toBeGreaterThanOrEqual(2)
  })

  it('bottom nav and sidebar items carry tour attributes', () => {
    const { container } = renderLayout()
    for (const target of ['nav-create', 'nav-orders', 'nav-recap', 'nav-guide']) {
      expect(
        container.querySelector(`[data-tour="${target}"][data-tour-scope="mobile"]`),
      ).not.toBeNull()
      expect(
        container.querySelector(`[data-tour="${target}"][data-tour-scope="desktop"]`),
      ).not.toBeNull()
    }
  })
})

describe('AppLayout branding', () => {
  it('shows the Kartika brand mark in sidebar and mobile header', () => {
    const { container } = renderLayout()
    expect(container.querySelectorAll('[data-slot="brand-mark"]').length).toBeGreaterThanOrEqual(2)
  })
})

describe('getNavigation', () => {
  it('hides users menu outside dev', () => {
    expect(getNavigation(false).some((item) => item.to === '/users')).toBe(false)
    expect(getNavigation(true).some((item) => item.to === '/users')).toBe(true)
  })

  it('orders items for the main flow', () => {
    expect(getNavigation(false).map((item) => item.tour)).toEqual([
      'nav-orders',
      'nav-create',
      'nav-recap',
      'nav-guide',
    ])
  })
})
