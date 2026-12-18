import { appendFileSync } from 'node:fs'
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test'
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

async function deployNewVersion(page: Page, label: string) {
  appendFileSync('dist/sw.js', `\n// e2e new version ${label} ${Date.now()}\n`)
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update())
}

function updatePrompt(page: Page, title = 'Versi baru tersedia') {
  return page.getByRole('status').filter({ hasText: title })
}

async function overlaps(a: Locator, b: Locator) {
  const [boxA, boxB] = [await a.boundingBox(), await b.boundingBox()]
  if (!boxA || !boxB) return false
  return (
    boxA.x < boxB.x + boxB.width &&
    boxB.x < boxA.x + boxA.width &&
    boxA.y < boxB.y + boxB.height &&
    boxB.y < boxA.y + boxA.height
  )
}

/** Meniru pengguna yang kembali: halaman sudah dikendalikan service worker. */
async function openControlled(page: Page, hash = '#/auth/sign-in') {
  await page.goto(hash)
  await waitForActiveServiceWorker(page)
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
}

async function openSignedOut(context: BrowserContext) {
  const page = await context.newPage()
  await mockApi(page)
  await openControlled(page)
  return page
}

test.describe('PWA', () => {
  // Test terakhir mengubah dist/sw.js untuk meniru deploy versi baru; jalankan berurutan.
  test.describe.configure({ mode: 'serial' })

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

  test('a newly deployed version waits for Muat ulang and keeps what the user typed', async ({
    page,
  }, testInfo) => {
    await mockApi(page)
    await page.goto('#/auth/sign-in')
    await waitForActiveServiceWorker(page)
    await page.getByLabel('Email').fill('draft@example.com')

    await deployNewVersion(page, testInfo.project.name)

    const prompt = page.getByRole('status').filter({ hasText: 'Versi baru tersedia' })
    await expect(prompt).toBeVisible({ timeout: 15_000 })
    await expect(page.getByLabel('Email')).toHaveValue('draft@example.com')

    await page.getByRole('button', { name: 'Nanti' }).click()
    await expect(prompt).toBeHidden()
    await expect(page.getByLabel('Email')).toHaveValue('draft@example.com')
  })

  test('Muat ulang switches to the new version and the prompt disappears', async ({
    page,
  }, testInfo) => {
    await mockApi(page)
    await openControlled(page)
    const before = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)
    expect(before).toContain('/kartika-order-notes/sw.js')

    await deployNewVersion(page, `reload ${testInfo.project.name}`)
    await expect(updatePrompt(page)).toBeVisible({ timeout: 15_000 })

    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button', { name: 'Muat ulang' }).click(),
    ])
    await expect(page.getByRole('heading', { name: 'Masuk ke aplikasi' })).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
    const state = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      return {
        waiting: Boolean(registration?.waiting),
        controlled: Boolean(navigator.serviceWorker.controller),
      }
    })
    expect(state).toEqual({ waiting: false, controlled: true })
  })

  test('another window applying the update never reloads a page with unsaved input', async ({
    context,
  }, testInfo) => {
    const typing = await openSignedOut(context)
    const other = await openSignedOut(context)
    await typing.getByLabel('Email').fill('draft@example.com')

    await deployNewVersion(other, `multi ${testInfo.project.name}`)
    await expect(updatePrompt(other)).toBeVisible({ timeout: 15_000 })
    await expect(updatePrompt(typing)).toBeVisible({ timeout: 15_000 })

    await Promise.all([
      other.waitForEvent('load'),
      other.getByRole('button', { name: 'Muat ulang' }).click(),
    ])
    await expect(updatePrompt(typing, 'Versi baru sudah aktif')).toBeVisible({ timeout: 15_000 })
    await expect(typing.getByLabel('Email')).toHaveValue('draft@example.com')
  })

  test('on phones the prompt never covers the save bar or the bottom menu', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'tata letak khusus HP')
    await mockApi(page, { authenticated: true })
    await openControlled(page, '#/orders/new?mode=manual')
    await expect(page.getByRole('heading', { name: 'Periksa & Koreksi Pesanan' })).toBeVisible()

    await deployNewVersion(page, 'layout mobile')
    const prompt = updatePrompt(page)
    await expect(prompt).toBeVisible({ timeout: 15_000 })

    const saveButton = page.getByRole('button', { name: 'Simpan Pesanan' })
    const bottomMenu = page.getByRole('navigation').filter({ hasText: 'Rekap' }).last()
    await expect(saveButton).toBeVisible()
    await expect(bottomMenu).toBeVisible()
    expect(await overlaps(prompt, saveButton), 'prompt menutupi tombol Simpan Pesanan').toBe(false)
    expect(await overlaps(prompt, bottomMenu), 'prompt menutupi menu bawah').toBe(false)
  })
})
