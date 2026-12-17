import { simulateParseOrderChat } from '@/features/orders/mock-order-draft'
import { ApiRequestError } from './client'
import type { MealPeriod, ServingStyle } from './order-services'
import type { SourceChannel } from './orders'

export const PARSE_CHAT_RAW_CHAT_MAX = 8000

/**
 * Penanda mode pembacaan chat AI.
 * Saat endpoint POST /api/v1/orders/parse-chat (Issue #8) sudah aktif di Express,
 * ubah adapter parseOrderChat() di bawah untuk memanggil apiRequest('/orders/parse-chat', ...).
 */
export const PARSE_CHAT_MODE = 'dummy' as const

export type ParseChatSimulationMode =
  | 'normal'
  | 'service_unavailable'
  | 'quota_exceeded'
  | 'rate_limited'

export interface ParseChatRequest {
  raw_chat: string
  reference_date?: string
  source_channel_hint?: SourceChannel
}

export interface ParsedOrderMenuItemDraft {
  item_name: string
  quantity: number | null
  quantity_unit: string | null
  sort_order?: number
  notes: string | null
}

export interface ParsedOrderServiceDraft {
  service_date: string | null
  meal_period: MealPeriod | null
  ready_time: string | null
  portion_count: number | null
  serving_style: ServingStyle | null
  package_name: string | null
  unit_price: number | null
  service_amount: number | null
  notes: string | null
  menu_items: ParsedOrderMenuItemDraft[]
}

export interface ParsedOrderDraft {
  event_label: string | null
  source_channel: SourceChannel | null
  delivery_address: string | null
  total_amount: number | null
  notes: string | null
  services: ParsedOrderServiceDraft[]
}

export type ParseChatResult =
  | {
      outcome: 'parsed'
      uncertain_fields: string[]
      warnings: string[]
      draft: ParsedOrderDraft
    }
  | {
      outcome: 'needs_clarification'
      uncertain_fields: []
      warnings: string[]
      draft: null
    }

export interface ParseChatErrorInfo {
  kind:
    | 'validation'
    | 'service_unavailable'
    | 'quota_exceeded'
    | 'rate_limited'
    | 'network'
    | 'unknown'
  title: string
  message: string
  showManualFallback: boolean
  showRetry: boolean
  inlineOnly: boolean
}

export function classifyParseChatError(error: unknown): ParseChatErrorInfo {
  if (error instanceof ApiRequestError) {
    if (error.code === 'VALIDATION_ERROR') {
      return {
        kind: 'validation',
        title: 'Input chat tidak valid',
        message: error.message,
        showManualFallback: false,
        showRetry: false,
        inlineOnly: true,
      }
    }

    if (error.code === 'AI_QUOTA_EXCEEDED') {
      return {
        kind: 'quota_exceeded',
        title: 'Kuota layanan AI sedang habis',
        message:
          error.message ||
          'Kuota API model AI habis. Anda tetap dapat mencatat dan menyimpan pesanan secara manual.',
        showManualFallback: true,
        showRetry: false,
        inlineOnly: false,
      }
    }

    if (error.code === 'RATE_LIMITED') {
      return {
        kind: 'rate_limited',
        title: 'Terlalu banyak permintaan ke layanan AI',
        message:
          error.message ||
          'Tunggu sebentar sebelum mencoba lagi, atau lanjutkan pengisian secara manual.',
        showManualFallback: true,
        showRetry: true,
        inlineOnly: false,
      }
    }

    if (error.code === 'AI_SERVICE_UNAVAILABLE') {
      return {
        kind: 'service_unavailable',
        title: 'Layanan AI sedang tidak tersedia',
        message:
          error.message ||
          'Layanan AI tidak merespons atau sedang dimatikan. Silakan lanjutkan dengan formulir manual.',
        showManualFallback: true,
        showRetry: true,
        inlineOnly: false,
      }
    }

    if (error.code === 'REQUEST_TIMEOUT' || error.code === 'NETWORK_ERROR') {
      return {
        kind: 'network',
        title: 'Koneksi ke layanan AI terputus atau timeout',
        message: error.message,
        showManualFallback: true,
        showRetry: true,
        inlineOnly: false,
      }
    }
  }

  return {
    kind: 'unknown',
    title: 'Pembacaan AI gagal',
    message:
      error instanceof Error
        ? error.message
        : 'Layanan AI tidak merespons. Gunakan formulir manual di bawah.',
    showManualFallback: true,
    showRetry: true,
    inlineOnly: false,
  }
}

export interface ParseChatOptions {
  simulationMode?: ParseChatSimulationMode
}

export function parseOrderChat(
  request: ParseChatRequest,
  options: ParseChatOptions = {},
): Promise<ParseChatResult> {
  return simulateParseOrderChat(request, options.simulationMode ?? 'normal')
}
