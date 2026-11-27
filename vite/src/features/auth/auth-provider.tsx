import { type PropsWithChildren, useEffect } from 'react'
import { useAuthStore } from './auth.store'

export function AuthProvider({ children }: PropsWithChildren) {
  useEffect(() => {
    void useAuthStore.getState().initialize()
  }, [])

  return children
}
