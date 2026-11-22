export const API_BASE_URL = __API_BASE_URL__.replace(/\/+$/, '')

export interface ApiErrorDetail {
  field: string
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

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<T> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)
  const headers = new Headers(init.headers)

  headers.set('Accept', 'application/json')
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
      ...init,
      headers,
      signal: controller.signal,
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
