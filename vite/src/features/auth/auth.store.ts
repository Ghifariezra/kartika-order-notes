import { create } from 'zustand'
import {
  type AuthSession,
  type AuthUser,
  getCurrentUser,
  signIn as requestSignIn,
  signOut as requestSignOut,
  signUp as requestSignUp,
  type SignInInput,
  type SignUpInput,
} from '@/api/auth'
import { ApiRequestError, setUnauthorizedHandler } from '@/api/client'
import { setAccessToken } from '@/lib/auth-token'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error'
export type AuthErrorSource = 'init' | 'expired' | 'submit' | null

interface AuthState {
  status: AuthStatus
  user: AuthUser | null
  expiresAt: string | null
  sessionType: AuthSession['session_type'] | null
  error: string | null
  errorSource: AuthErrorSource
  initialize: () => Promise<void>
  signIn: (input: SignInInput) => Promise<void>
  signUp: (input: SignUpInput) => Promise<void>
  signOut: () => Promise<void>
  clearError: () => void
}

let initializationPromise: Promise<void> | null = null

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.'
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiRequestError && error.statusCode === 401
}

function applySession(session: AuthSession) {
  return {
    status: 'authenticated' as const,
    user: session.user,
    expiresAt: session.expires_at,
    sessionType: session.session_type,
    error: null,
    errorSource: null,
  }
}

function clearSession() {
  return {
    status: 'unauthenticated' as const,
    user: null,
    expiresAt: null,
    sessionType: null,
    error: null,
    errorSource: null,
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: null,
  expiresAt: null,
  sessionType: null,
  error: null,
  errorSource: null,

  clearError: () => set({ error: null, errorSource: null }),

  initialize: () => {
    if (initializationPromise) return initializationPromise

    initializationPromise = (async () => {
      set({ status: 'loading', error: null, errorSource: null })

      try {
        const session = await getCurrentUser()
        set(applySession(session))
      } catch (error) {
        if (isUnauthorized(error)) {
          set(clearSession())
        } else {
          set({
            status: 'error',
            error: getErrorMessage(error),
            errorSource: 'init',
          })
        }
      } finally {
        initializationPromise = null
      }
    })()

    return initializationPromise
  },

  signIn: async (input) => {
    set({ error: null, errorSource: null })

    try {
      const session = await requestSignIn(input)
      if (session.access_token) setAccessToken(session.access_token)
      set(applySession(session))
    } catch (error) {
      set({ error: getErrorMessage(error), errorSource: 'submit' })
      throw error
    }
  },

  signUp: async (input) => {
    set({ error: null, errorSource: null })

    try {
      const session = await requestSignUp(input)
      if (session.access_token) setAccessToken(session.access_token)
      set(applySession(session))
    } catch (error) {
      set({ error: getErrorMessage(error), errorSource: 'submit' })
      throw error
    }
  },

  signOut: async () => {
    try {
      await requestSignOut()
      setAccessToken(null)
      set(clearSession())
    } catch (error) {
      if (isUnauthorized(error)) {
        setAccessToken(null)
        set(clearSession())
        return
      }

      set({ error: getErrorMessage(error), errorSource: 'submit' })
      throw error
    }
  },
}))

setUnauthorizedHandler(() => {
  useAuthStore.setState({
    status: 'unauthenticated',
    user: null,
    expiresAt: null,
    sessionType: null,
    error: 'Sesi telah berakhir. Silakan masuk kembali.',
    errorSource: 'expired',
  })
})
