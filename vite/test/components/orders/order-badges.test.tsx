import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  MealPeriodBadge,
  MockupModeBanner,
  SourceChannelBadge,
} from '@/components/orders/order-badges'

afterEach(cleanup)

describe('MealPeriodBadge', () => {
  it.each([
    ['pagi', 'Pagi'],
    ['siang', 'Siang'],
    ['malam', 'Malam'],
  ] as const)('menampilkan label untuk %s', (period, label) => {
    render(<MealPeriodBadge period={period} />)

    expect(screen.getByText(label)).toBeInTheDocument()
  })
})

describe('SourceChannelBadge', () => {
  it.each([
    ['whatsapp', 'WhatsApp'],
    ['tiktok', 'TikTok'],
    ['langsung', 'Langsung'],
    ['lainnya', 'Lainnya'],
  ] as const)('menampilkan label untuk %s', (channel, label) => {
    render(<SourceChannelBadge channel={channel} />)

    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it('fallback kalau channel null', () => {
    render(<SourceChannelBadge channel={null} />)

    expect(screen.getByText('Sumber belum dicatat')).toBeInTheDocument()
  })
})

describe('MockupModeBanner', () => {
  it('judul default dan deskripsi', () => {
    render(<MockupModeBanner description="Data belum tersimpan." />)

    expect(screen.getByText('Mode Mockup Sementara')).toBeInTheDocument()
    expect(screen.getByText('Data belum tersimpan.')).toBeInTheDocument()
  })

  it('judul custom', () => {
    render(<MockupModeBanner description="x" title="Judul Lain" />)

    expect(screen.getByText('Judul Lain')).toBeInTheDocument()
  })
})
