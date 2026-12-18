import type { VitePWAOptions } from 'vite-plugin-pwa'

/**
 * PWA ringan: hanya tampilan aplikasi yang disimpan di perangkat.
 * Data API tidak pernah di-cache (tanpa runtimeCaching) dan versi baru
 * hanya dipakai setelah pengguna menekan "Muat ulang".
 */
export function createPwaOptions(base: string): Partial<VitePWAOptions> {
  return {
    registerType: 'prompt',
    injectRegister: false,
    includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
    devOptions: { enabled: false },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      navigateFallback: 'index.html',
      cleanupOutdatedCaches: true,
    },
    manifest: {
      id: base,
      name: 'Kartika Order Notes — Masakan Kartika',
      short_name: 'Kartika',
      description: 'Pencatatan pesanan katering terpusat dan rekap bulanan untuk Masakan Kartika',
      lang: 'id',
      display: 'standalone',
      orientation: 'portrait',
      theme_color: '#9A3412',
      background_color: '#FAF8F5',
      scope: base,
      start_url: `${base}#/orders`,
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
  }
}
