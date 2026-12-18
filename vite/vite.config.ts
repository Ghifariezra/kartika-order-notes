import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { createPwaOptions } from './pwa.config.ts'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const apiBaseUrl = env.VITE_API_BASE_URL?.trim()
  const apiProxyTarget = env.API_PROXY_TARGET?.trim()

  if (!apiBaseUrl) {
    throw new Error(`VITE_API_BASE_URL is required for "${mode}" mode.`)
  }

  const base = command === 'build' ? '/kartika-order-notes/' : '/'

  return {
    base,
    plugins: [react(), tailwindcss(), VitePWA(createPwaOptions(base))],

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    define: {
      __API_BASE_URL__: JSON.stringify(apiBaseUrl),
    },

    server: {
      proxy: apiProxyTarget
        ? {
            '/api': {
              target: apiProxyTarget,
              changeOrigin: true,
            },
          }
        : undefined,
    },
  }
})
