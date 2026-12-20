import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BrandMark } from '@/components/common/brand-mark'

describe('BrandMark', () => {
  it('renders decorative solid mark by default', () => {
    const { container } = render(<BrandMark className="size-10" />)
    const svg = container.querySelector('svg[data-slot="brand-mark"]')
    expect(svg).not.toBeNull()
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('data-variant', 'solid')
    expect(svg?.getAttribute('class')).toContain('size-10')
    expect(container.querySelector('rect')?.getAttribute('fill')).toBe('#9A3412')
  })

  it('light variant uses cream tile for terracotta backgrounds', () => {
    const { container } = render(<BrandMark variant="light" />)
    expect(container.querySelector('svg')).toHaveAttribute('data-variant', 'light')
    expect(container.querySelector('rect')?.getAttribute('fill')).toBe('#FFF7ED')
  })
})
