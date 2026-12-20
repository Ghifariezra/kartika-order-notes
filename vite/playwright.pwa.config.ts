import { defineConfig, devices } from '@playwright/test'
import { E2E_API_URL } from './playwright.config'

const PORT = 4174
const BASE_PATH = '/kartika-order-notes/'

// Service worker hanya ada di build produksi, jadi test PWA memakai `vite preview`.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/pwa.e2e.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}${BASE_PATH}`,
    serviceWorkers: 'allow',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --base ${BASE_PATH} --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}${BASE_PATH}`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { VITE_API_BASE_URL: E2E_API_URL },
  },
})
