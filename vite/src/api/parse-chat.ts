import { simulateParseOrderChat } from '@/features/orders/mock-order-draft'
import type { MealPeriod, ServingStyle } from './order-services'
import type { SourceChannel } from './orders'

export const PARSE_CHAT_RAW_CHAT_MAX = 8000

/**
 * Penanda mode pembacaan chat AI.
 * Saat endpoint POST /api/v1/orders/parse-chat (Issue #8) sudah aktif di Express,
 * ubah adapter parseOrderChat() di bawah untuk memanggil apiRequest('/orders/parse-chat', ...).
 */
export const PARSE_CHAT_MODE = 'dummy' as const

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

export interface ParseChatOptions {
  simulateFailure?: boolean
}

export function parseOrderChat(
  request: ParseChatRequest,
  options: ParseChatOptions = {},
): Promise<ParseChatResult> {
  return simulateParseOrderChat(request, Boolean(options.simulateFailure))
}
