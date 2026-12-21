import { getAccessToken, setAccessToken } from '@/lib/auth-token'

export const API_BASE_URL = __API_BASE_URL__.replace(/\/+$/, '')

export interface ApiErrorDetail {
  field?: string
  message: string
}

interface SuccessEnvelope<T> {
  success: true
  data: T
}

interface ErrorEnvelope {
  success: false
  error: {
    code: string
    message: string
    details?: ApiErrorDetail[]
  }
}

export type QueryValue = string | number | boolean | null | undefined

export type QueryParams = Record<string, QueryValue>

export interface ApiRequestOptions extends RequestInit {
  requiresAuth?: boolean
}

type UnauthorizedHandler = () => void

let unauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

export class ApiRequestError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly details: ApiErrorDetail[]

  constructor(message: string, statusCode: number, code: string, details: ApiErrorDetail[] = []) {
    super(message)
    this.name = 'ApiRequestError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isSuccessEnvelope<T>(value: unknown): value is SuccessEnvelope<T> {
  return isRecord(value) && value.success === true && 'data' in value
}

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  if (!isRecord(value) || value.success !== false || !isRecord(value.error)) {
    return false
  }

  return typeof value.error.code === 'string' && typeof value.error.message === 'string'
}

export function withQuery(path: string, query?: QueryParams): string {
  if (!query) return path

  const params = new URLSearchParams()

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue
    params.set(key, String(value))
  }

  const search = params.toString()

  if (!search) return path

  return `${path}${path.includes('?') ? '&' : '?'}${search}`
}

export async function apiRequest<T>(
  path: string,
  init: ApiRequestOptions = {},
  timeoutMs = 15_000,
): Promise<T> {
  const { requiresAuth = false, ...requestInit } = init

  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)
  const headers = new Headers(requestInit.headers)

  headers.set('Accept', 'application/json')

  const token = getAccessToken()
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  if (requestInit.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
      ...requestInit,
      headers,
      signal: controller.signal,
      credentials: requestInit.credentials ?? 'include',
    })
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiRequestError(
        'Permintaan ke API melewati batas waktu. Coba lagi.',
        0,
        'REQUEST_TIMEOUT',
      )
    }

    throw new ApiRequestError(
      error instanceof Error
        ? `Tidak dapat terhubung ke API: ${error.message}`
        : 'Tidak dapat terhubung ke API.',
      0,
      'NETWORK_ERROR',
    )
  } finally {
    window.clearTimeout(timeoutId)
  }

  const payload: unknown = await response.json().catch(() => undefined)

  if (!response.ok) {
    if (response.status === 401 && requiresAuth) {
      setAccessToken(null)
      unauthorizedHandler?.()
    }

    if (isErrorEnvelope(payload)) {
      throw new ApiRequestError(
        payload.error.message,
        response.status,
        payload.error.code,
        payload.error.details ?? [],
      )
    }

    throw new ApiRequestError(
      `API mengembalikan HTTP ${response.status}.`,
      response.status,
      'HTTP_ERROR',
    )
  }

  if (!isSuccessEnvelope<T>(payload)) {
    throw new ApiRequestError(
      'Format response API tidak sesuai kontrak.',
      response.status,
      'INVALID_RESPONSE',
    )
  }

  return payload.data
}

export function apiGet<T>(path: string, query?: QueryParams): Promise<T> {
  return apiRequest<T>(withQuery(path, query))
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function apiDelete<T>(path: string): Promise<T> {
  return apiRequest<T>(path, {
    method: 'DELETE',
  })
}
