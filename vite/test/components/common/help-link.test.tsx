import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { HelpLink } from '@/components/common/help-link'
import { GUIDE_TABS, guideHref, parseGuideTab } from '@/features/guide/guide-tabs'

describe('HelpLink', () => {
  it('renders link to guide tab', () => {
    render(
      <MemoryRouter>
        <HelpLink tab="rekap" />
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: 'Panduan halaman ini' })
    expect(link.getAttribute('href')).toMatch(/\/guide\?tab=rekap$/)
  })
})

describe('guide tabs', () => {
  it('parses known and unknown tabs', () => {
    expect(parseGuideTab('rekap')).toBe('rekap')
    expect(parseGuideTab('xyz')).toBe('ringkasan')
    expect(parseGuideTab(null)).toBe('ringkasan')
  })

  it('builds href and exposes five tabs', () => {
    expect(guideHref('catat')).toBe('/guide?tab=catat')
    expect(GUIDE_TABS.map((tab) => tab.value)).toEqual([
      'ringkasan',
      'catat',
      'pesanan',
      'rekap',
      'privasi',
    ])
  })
})
