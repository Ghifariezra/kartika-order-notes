import { useState } from 'react'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'
import { vi } from 'vitest'

export const pwaStub = {
  needRefresh: false,
  options: undefined as RegisterSWOptions | undefined,
  updateServiceWorker: vi.fn(async (_reload?: boolean) => {}),
}

export function useRegisterSW(options: RegisterSWOptions = {}) {
  pwaStub.options = options
  const needRefresh = useState(pwaStub.needRefresh)
  const offlineReady = useState(false)
  return { needRefresh, offlineReady, updateServiceWorker: pwaStub.updateServiceWorker }
}
