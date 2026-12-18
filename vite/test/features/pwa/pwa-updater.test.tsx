import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { PwaUpdater } from '@/features/pwa/pwa-updater'
import { pwaStub } from '../../stubs/pwa-register-react'

describe('PwaUpdater', () => {
  beforeEach(() => {
    pwaStub.needRefresh = false
    pwaStub.updateServiceWorker.mockClear()
  })

  it('stays hidden while no new version is waiting', () => {
    render(<PwaUpdater />)
    expect(screen.queryByText('Versi baru tersedia')).not.toBeInTheDocument()
  })

  it('announces a waiting version with reload and later buttons', () => {
    pwaStub.needRefresh = true
    render(<PwaUpdater />)
    expect(screen.getByRole('status')).toHaveTextContent('Versi baru tersedia')
    expect(screen.getByText('Muat ulang tampilan untuk memakai versi terbaru.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Muat ulang' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nanti' })).toBeInTheDocument()
  })

  it('applies the new version only when the user taps Muat ulang', async () => {
    pwaStub.needRefresh = true
    render(<PwaUpdater />)
    await userEvent.click(screen.getByRole('button', { name: 'Muat ulang' }))
    expect(pwaStub.updateServiceWorker).toHaveBeenCalledTimes(1)
    expect(pwaStub.updateServiceWorker).toHaveBeenCalledWith(true)
  })

  it('Nanti hides the prompt without reloading so unsaved forms stay intact', async () => {
    pwaStub.needRefresh = true
    render(<PwaUpdater />)
    await userEvent.click(screen.getByRole('button', { name: 'Nanti' }))
    expect(screen.queryByText('Versi baru tersedia')).not.toBeInTheDocument()
    expect(pwaStub.updateServiceWorker).not.toHaveBeenCalled()
  })
})
