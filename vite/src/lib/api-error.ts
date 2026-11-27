import { ApiRequestError } from '@/api/client'

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    const details = error.details.map((detail) =>
      detail.field ? `${detail.field}: ${detail.message}` : detail.message,
    )
    return details.length > 0 ? `${error.message} ${details.join('; ')}` : error.message
  }

  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.'
}
