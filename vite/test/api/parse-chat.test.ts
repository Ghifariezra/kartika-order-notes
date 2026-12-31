import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL, ApiRequestError } from '@/api/client'
import {
  classifyParseChatError,
  PARSE_CHAT_MODE,
  PARSE_CHAT_TIMEOUT_MS,
  type ParseChatResult,
  parseOrderChat,
} from '@/api/parse-chat'
import { callAt, errorResponse, mockFetch, okResponse } from '../helpers/http'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('classifyParseChatError', () => {
  it.each([
    ['VALIDATION_ERROR', 'validation', false, false, true],
    ['AI_QUOTA_EXCEEDED', 'quota_exceeded', true, false, false],
    ['RATE_LIMITED', 'rate_limited', true, true, false],
    ['AI_SERVICE_UNAVAILABLE', 'service_unavailable', true, true, false],
    ['REQUEST_TIMEOUT', 'network', true, true, false],
    ['NETWORK_ERROR', 'network', true, true, false],
  ])('memetakan %s', (code, kind, showManualFallback, showRetry, inlineOnly) => {
    const info = classifyParseChatError(new ApiRequestError('pesan', 400, code))

    expect(info).toMatchObject({ kind, showManualFallback, showRetry, inlineOnly })
  })

  it('tetap menawarkan formulir manual untuk error tak dikenal', () => {
    expect(classifyParseChatError(new Error('boom'))).toMatchObject({
      kind: 'unknown',
      message: 'boom',
      showManualFallback: true,
    })
  })
})

describe('parseOrderChat mode live', () => {
  it('menggunakan PARSE_CHAT_MODE = live dan mengirim POST /orders/parse-chat dengan credentials', async () => {
    expect(PARSE_CHAT_MODE).toBe('live')
    // Express memutus layanan AI pada 85 detik; frontend harus menunggu lebih lama agar pesan 503
    // dari Express sampai ke pengguna.
    expect(PARSE_CHAT_TIMEOUT_MS).toBeGreaterThan(85_000)

    const sampleResult: ParseChatResult = {
      outcome: 'parsed',
      uncertain_fields: ['delivery_address'],
      warnings: ['Alamat pengiriman belum disebutkan.'],
      draft: {
        event_label: 'Rapat Kerja',
        source_channel: 'whatsapp',
        delivery_address: null,
        total_amount: null,
        notes: null,
        services: [
          {
            service_date: '2026-12-20',
            meal_period: 'siang',
            ready_time: '12:00',
            portion_count: 50,
            serving_style: 'nasi_kotak',
            package_name: null,
            unit_price: null,
            service_amount: null,
            notes: null,
            menu_items: [],
          },
        ],
      },
    }

    const fetchMock = mockFetch()
    fetchMock.mockResolvedValueOnce(okResponse(sampleResult))

    const result = await parseOrderChat({
      raw_chat: 'Pesan 50 porsi nasi kotak',
      source_channel_hint: 'whatsapp',
    })

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/orders/parse-chat`)
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('include')
    expect(JSON.parse(init.body as string)).toEqual({
      raw_chat: 'Pesan 50 porsi nasi kotak',
      source_channel_hint: 'whatsapp',
    })
    expect(result).toEqual(sampleResult)
  })

  it.each([
    [503, 'AI_SERVICE_UNAVAILABLE', 'Layanan AI mati', 'service_unavailable', true, true],
    [429, 'AI_QUOTA_EXCEEDED', 'Kuota habis', 'quota_exceeded', true, false],
    [429, 'RATE_LIMITED', 'Terlalu banyak permintaan', 'rate_limited', true, true],
    [400, 'VALIDATION_ERROR', 'raw_chat wajib diisi', 'validation', false, false],
  ])(
    'melempar ApiRequestError %i %s dan terpetakan untuk UI fallback',
    async (status, code, message, expectedKind, expectedFallback, expectedRetry) => {
      const fetchMock = mockFetch()
      fetchMock.mockResolvedValueOnce(errorResponse(status, code, message))

      let caught: unknown
      try {
        await parseOrderChat({ raw_chat: 'Pesan 10 porsi' })
      } catch (error) {
        caught = error
      }

      expect(caught).toBeInstanceOf(ApiRequestError)
      expect(caught).toMatchObject({ statusCode: status, code, message })
      expect(classifyParseChatError(caught)).toMatchObject({
        kind: expectedKind,
        showManualFallback: expectedFallback,
        showRetry: expectedRetry,
      })
    },
  )
})
