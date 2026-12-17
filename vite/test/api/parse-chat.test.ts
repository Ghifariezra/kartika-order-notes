import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '@/api/client'
import {
  classifyParseChatError,
  type ParseChatSimulationMode,
  parseOrderChat,
} from '@/api/parse-chat'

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

describe('parseOrderChat mode simulasi', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each<[ParseChatSimulationMode, number, string]>([
    ['service_unavailable', 503, 'AI_SERVICE_UNAVAILABLE'],
    ['quota_exceeded', 429, 'AI_QUOTA_EXCEEDED'],
    ['rate_limited', 429, 'RATE_LIMITED'],
  ])('mode %s melempar %i %s', async (simulationMode, status, code) => {
    vi.useFakeTimers()
    const assertion = expect(
      parseOrderChat({ raw_chat: 'pesan 10 porsi' }, { simulationMode }),
    ).rejects.toMatchObject({ statusCode: status, code })

    await vi.runAllTimersAsync()
    await assertion
  })
})
