import { describe, expect, it } from 'vitest'
import { createPwaOptions } from '../../pwa.config'

describe('createPwaOptions', () => {
  const options = createPwaOptions('/kartika-order-notes/')

  it('asks before activating a new version and never runs in dev', () => {
    expect(options.registerType).toBe('prompt')
    expect(options.devOptions?.enabled).toBe(false)
  })

  it('precaches only the app shell and never caches API responses', () => {
    expect(options.workbox?.runtimeCaching).toBeUndefined()
    expect(options.workbox?.navigateFallback).toBe('index.html')
    expect(options.workbox?.globPatterns).toEqual(['**/*.{js,css,html,svg,png,woff2}'])
  })

  it('describes the installed app in Indonesian with the Kartika brand', () => {
    const manifest = options.manifest
    if (!manifest) throw new Error('manifest missing')
    expect(manifest.name).toBe('Kartika Order Notes — Masakan Kartika')
    expect(manifest.short_name).toBe('Kartika')
    expect(manifest.lang).toBe('id')
    expect(manifest.display).toBe('standalone')
    expect(
      manifest.orientation,
      'jangan kunci orientasi: tabel rekap perlu layar mendatar',
    ).toBeUndefined()
    expect(manifest.theme_color).toBe('#9A3412')
    expect(manifest.background_color).toBe('#FAF8F5')
    expect(manifest.scope).toBe('/kartika-order-notes/')
    expect(manifest.start_url).toBe('/kartika-order-notes/#/orders')
    expect(manifest.icons?.map((icon) => icon.src)).toEqual([
      'icon-192.png',
      'icon-512.png',
      'icon-maskable-512.png',
    ])
    expect(manifest.icons?.find((icon) => icon.purpose === 'maskable')?.sizes).toBe('512x512')
  })
})
