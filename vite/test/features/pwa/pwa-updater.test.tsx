import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PwaUpdater } from '@/features/pwa/pwa-updater'
import { reloadPage } from '@/features/pwa/reload-page'
import { pwaStub } from '../../stubs/pwa-register-react'

vi.mock('@/features/pwa/reload-page', () => ({ reloadPage: vi.fn() }))

function registration(waiting: boolean) {
  return {
    waiting: waiting ? ({} as ServiceWorker) : null,
    update: vi.fn(async () => {}),
  } as unknown as ServiceWorkerRegistration
}

function registerWith(reg: ServiceWorkerRegistration) {
  act(() => pwaStub.options?.onRegisteredSW?.('sw.js', reg))
}

describe('PwaUpdater', () => {
  beforeEach(() => {
    pwaStub.needRefresh = false
    pwaStub.updateServiceWorker.mockClear()
    vi.mocked(reloadPage).mockClear()
  })

  it('stays hidden while no new version is waiting', () => {
    render(<PwaUpdater />)
    expect(screen.queryByText('Versi baru tersedia')).not.toBeInTheDocument()
  })

  it('announces a waiting version and asks to save first', () => {
    pwaStub.needRefresh = true
    render(<PwaUpdater />)
    expect(screen.getByRole('status')).toHaveTextContent('Versi baru tersedia')
    expect(screen.getByRole('status')).toHaveClass('print-hidden')
    expect(screen.getByText(/Simpan dulu data yang sedang diisi/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Muat ulang' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nanti' })).toBeInTheDocument()
  })

  it('Muat ulang activates the waiting version, then reloads once it takes control', async () => {
    pwaStub.needRefresh = true
    render(<PwaUpdater />)
    registerWith(registration(true))
    await userEvent.click(screen.getByRole('button', { name: 'Muat ulang' }))
    expect(pwaStub.updateServiceWorker).toHaveBeenCalledTimes(1)
    expect(reloadPage).not.toHaveBeenCalled()
    act(() => pwaStub.options?.onNeedReload?.())
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  it('Muat ulang reloads directly when no version is waiting anymore', async () => {
    pwaStub.needRefresh = true
    render(<PwaUpdater />)
    registerWith(registration(false))
    await userEvent.click(screen.getByRole('button', { name: 'Muat ulang' }))
    expect(pwaStub.updateServiceWorker).not.toHaveBeenCalled()
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  it('a version activated from another window never reloads this page by itself', async () => {
    render(<PwaUpdater />)
    registerWith(registration(false))
    act(() => pwaStub.options?.onNeedReload?.())
    expect(reloadPage).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Versi baru sudah aktif')
    await userEvent.click(screen.getByRole('button', { name: 'Muat ulang' }))
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  it('Nanti hides the prompt without reloading so unsaved forms stay intact', async () => {
    pwaStub.needRefresh = true
    render(<PwaUpdater />)
    await userEvent.click(screen.getByRole('button', { name: 'Nanti' }))
    expect(screen.queryByText('Versi baru tersedia')).not.toBeInTheDocument()
    expect(pwaStub.updateServiceWorker).not.toHaveBeenCalled()
    expect(reloadPage).not.toHaveBeenCalled()
  })

  it('reminds again when the app comes back to the foreground with a version still waiting', async () => {
    pwaStub.needRefresh = true
    render(<PwaUpdater />)
    const reg = registration(true)
    registerWith(reg)
    await userEvent.click(screen.getByRole('button', { name: 'Nanti' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(reg.update).toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Versi baru tersedia')
  })
})
