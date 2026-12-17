import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/ui/button'

describe('Button', () => {
  it('memanggil onClick saat diklik', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Simpan</Button>)

    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
