import { apiRequest } from './client'

export interface AuthUser {
  id: string
  full_name: string
  email: string
}

export interface AuthSession {
  user: AuthUser
  access_token?: string
  token_type: 'Bearer'
  session_type: 'cookie' | 'bearer'
  expires_at: string
}

export interface SignInInput {
  email: string
  password: string
}

export interface SignUpInput {
  full_name: string
  email: string
  password: string
}

// Render free-tier dapat memerlukan waktu bangun > 15 detik pada request awal.
const AUTH_TIMEOUT_MS = 45_000

export function signIn(input: SignInInput): Promise<AuthSession> {
  return apiRequest<AuthSession>(
    '/auth/signin',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    AUTH_TIMEOUT_MS,
  )
}

export function signUp(input: SignUpInput): Promise<AuthSession> {
  return apiRequest<AuthSession>(
    '/auth/signup',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    AUTH_TIMEOUT_MS,
  )
}

export function getCurrentUser(): Promise<AuthSession> {
  return apiRequest<AuthSession>(
    '/auth/me',
    {
      requiresAuth: true,
    },
    AUTH_TIMEOUT_MS,
  )
}

export function signOut(): Promise<{ logged_out: boolean }> {
  return apiRequest<{ logged_out: boolean }>('/auth/logout', {
    method: 'POST',
    requiresAuth: true,
  })
}
