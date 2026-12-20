import { apiRequest, type QueryParams, withQuery } from './client'
import type { CreateOrderServiceInput, OrderService } from './order-services'

export type SourceChannel = 'whatsapp' | 'tiktok' | 'langsung' | 'lainnya'

export interface CateringOrder {
  id: string
  user_id: string | null
  event_label: string | null
  source_channel: SourceChannel | null
  delivery_address: string
  total_amount: string | null
  notes: string | null
  created_at: string
  updated_at: string
  services: OrderService[]
}

export interface CreateCateringOrderInput {
  event_label?: string | null
  source_channel?: SourceChannel | null
  delivery_address: string
  total_amount?: number | null
  notes?: string | null
  services: CreateOrderServiceInput[]
}

export interface UpdateCateringOrderInput {
  event_label?: string | null
  source_channel?: SourceChannel | null
  delivery_address?: string
  total_amount?: number | null
  notes?: string | null
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  total_pages: number
}

export interface PaginatedResult<T> {
  items: T[]
  pagination: PaginationMeta
}

export interface ListOrdersQuery {
  q?: string
  source_channel?: SourceChannel
  date_from?: string
  date_to?: string
  page?: number
  limit?: number
}

export function listCateringOrders(
  query: ListOrdersQuery = {},
): Promise<PaginatedResult<CateringOrder>> {
  const params: QueryParams = {
    q: query.q,
    source_channel: query.source_channel,
    date_from: query.date_from,
    date_to: query.date_to,
    page: query.page,
    limit: query.limit,
  }
  return apiRequest<PaginatedResult<CateringOrder>>(withQuery('/orders', params), {
    requiresAuth: true,
  })
}

export function getCateringOrder(orderId: string): Promise<CateringOrder> {
  return apiRequest<CateringOrder>(`/orders/${encodeURIComponent(orderId)}`, {
    requiresAuth: true,
  })
}

export function createCateringOrder(input: CreateCateringOrderInput): Promise<CateringOrder> {
  return apiRequest<CateringOrder>('/orders', {
    method: 'POST',
    body: JSON.stringify(input),
    requiresAuth: true,
  })
}

export function updateCateringOrder(
  orderId: string,
  input: UpdateCateringOrderInput,
): Promise<CateringOrder> {
  return apiRequest<CateringOrder>(`/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
    requiresAuth: true,
  })
}

export function deleteCateringOrder(orderId: string): Promise<{ id: string; deleted: boolean }> {
  return apiRequest<{ id: string; deleted: boolean }>(`/orders/${encodeURIComponent(orderId)}`, {
    method: 'DELETE',
    requiresAuth: true,
  })
}
