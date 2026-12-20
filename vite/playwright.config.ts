import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
// Kalau vite.config.ts punya `base` (mis. '/nama-repo/' untuk GitHub Pages), set E2E_BASE_PATH sama persis.
const BASE_PATH = process.env.E2E_BASE_PATH ?? '/'
// API palsu: semua request ke origin ini di-intercept oleh e2e/support/mock-api.ts
export const E2E_API_URL = 'http://127.0.0.1:4010'

const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: './e2e',
  // Pakai suffix .e2e.ts supaya Vitest (yang mencari *.test|spec.*) tidak ikut menjalankannya.
  testMatch: '**/*.e2e.ts',
  // pwa.e2e.ts butuh build produksi; jalankan lewat `pnpm test:e2e:pwa`.
  testIgnore: '**/pwa.e2e.ts',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}${BASE_PATH}`,
    trace: 'on-first-retry',
    // Mock API memakai page.route; service worker tidak boleh ikut campur.
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      testMatch: /(guide|onboarding|recap-export|visual)\.e2e\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `pnpm exec vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}${BASE_PATH}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
    // Pastikan vite.config.ts membaca VITE_API_BASE_URL -> __API_BASE_URL__
    env: { VITE_API_BASE_URL: E2E_API_URL },
  },
})
