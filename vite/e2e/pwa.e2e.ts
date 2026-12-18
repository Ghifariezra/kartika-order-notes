import { expect, type Page, test } from '@playwright/test'
import { E2E_API_URL } from '../playwright.config'
import { mockApi } from './support/mock-api'

async function waitForActiveServiceWorker(page: Page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const worker = registration.active
    if (worker && worker.state !== 'activated') {
      await new Promise<void>((resolve) => {
        worker.addEventListener('statechange', () => {
          if (worker.state === 'activated') resolve()
        })
      })
    }
    return { state: registration.active?.state, scope: registration.scope }
  })
}

test.describe('PWA', () => {
  test('manifest describes the installable Kartika app with reachable icons', async ({
    page,
    request,
  }) => {
    await page.goto('#/auth/sign-in')
    const href = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(href).toBe('/kartika-order-notes/manifest.webmanifest')

    const response = await request.get(href ?? '')
    expect(response.ok()).toBe(true)
    const manifest = await response.json()
    expect(manifest.short_name).toBe('Kartika')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('/kartika-order-notes/#/orders')
    expect(manifest.icons).toHaveLength(3)
    for (const icon of manifest.icons as { src: string }[]) {
      const iconResponse = await request.get(icon.src)
      expect(iconResponse.ok(), icon.src).toBe(true)
      expect(iconResponse.headers()['content-type']).toContain('image/png')
    }
  })

  test('service worker activates for the app scope', async ({ page }) => {
    await mockApi(page)
    await page.goto('#/auth/sign-in')
    const worker = await waitForActiveServiceWorker(page)
    expect(worker.state).toBe('activated')
    expect(worker.scope).toBe('http://127.0.0.1:4174/kartika-order-notes/')
  })

  test('app shell still opens offline instead of a blank page', async ({ page, context }) => {
    await mockApi(page)
    await page.goto('#/auth/sign-in')
    await waitForActiveServiceWorker(page)
    await expect(page.getByRole('heading', { name: 'Masuk ke aplikasi' })).toBeVisible()

    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await context.setOffline(true)
    const offlineResponse = await page.reload()
    expect(offlineResponse?.fromServiceWorker()).toBe(true)
    await expect(page.getByText('Masakan Kartika').filter({ visible: true }).first()).toBeVisible()
    await context.setOffline(false)
  })

  test('order data from the API is never stored in the service worker cache', async ({ page }) => {
    await mockApi(page, { authenticated: true })
    await page.goto('#/orders')
    await waitForActiveServiceWorker(page)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Daftar Pesanan' })).toBeVisible()

    const cachedUrls = await page.evaluate(async () => {
      const urls: string[] = []
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        for (const request of await cache.keys()) urls.push(request.url)
      }
      return urls
    })
    expect(cachedUrls.length).toBeGreaterThan(0)
    expect(cachedUrls.filter((url) => url.startsWith(E2E_API_URL))).toEqual([])
    expect(
      cachedUrls.every((url) => url.startsWith('http://127.0.0.1:4174/kartika-order-notes/')),
    ).toBe(true)
  })
})
