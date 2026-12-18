import { useState } from 'react'
import { vi } from 'vitest'

export const pwaStub = {
  needRefresh: false,
  updateServiceWorker: vi.fn(async (_reload?: boolean) => {}),
}

export function useRegisterSW() {
  const needRefresh = useState(pwaStub.needRefresh)
  const offlineReady = useState(false)
  return { needRefresh, offlineReady, updateServiceWorker: pwaStub.updateServiceWorker }
}
