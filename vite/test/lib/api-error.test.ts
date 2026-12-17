import { describe, expect, it } from 'vitest'
import { ApiRequestError } from '@/api/client'
import { getApiErrorMessage } from '@/lib/api-error'

describe('getApiErrorMessage', () => {
  it('pesan saja kalau tidak ada details', () => {
    expect(getApiErrorMessage(new ApiRequestError('Gagal.', 400, 'BAD'))).toBe('Gagal.')
  })

  it('menggabungkan details dengan field', () => {
    const error = new ApiRequestError('Tidak valid.', 422, 'VALIDATION_ERROR', [
      { field: 'email', message: 'wajib diisi' },
      { message: 'umum' },
    ])

    expect(getApiErrorMessage(error)).toBe('Tidak valid. email: wajib diisi; umum')
  })

  it('Error biasa -> message-nya', () => {
    expect(getApiErrorMessage(new Error('boom'))).toBe('boom')
  })

  it('nilai non-Error -> pesan default', () => {
    expect(getApiErrorMessage('string')).toBe('Terjadi kesalahan yang tidak diketahui.')
    expect(getApiErrorMessage(undefined)).toBe('Terjadi kesalahan yang tidak diketahui.')
  })
})
