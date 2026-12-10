import { apiRequest } from './client'

export type MealPeriod = 'pagi' | 'siang' | 'malam'
export type ServingStyle = 'prasmanan' | 'nasi_kotak' | 'lainnya'

export interface OrderMenuItem {
  id: string
  service_id: string
  item_name: string
  quantity: string | null
  quantity_unit: string | null
  sort_order: number
  notes: string | null
  created_at: string
}

export interface OrderService {
  id: string
  order_id: string
  service_date: string
  meal_period: MealPeriod
  ready_time: string | null
  portion_count: number
  serving_style: ServingStyle | null
  package_name: string | null
  unit_price: string | null
  service_amount: string | null
  notes: string | null
  created_at: string
  updated_at: string
  menu_items: OrderMenuItem[]
}

export interface CreateOrderMenuItemInput {
  item_name: string
  quantity?: number | null
  quantity_unit?: string | null
  sort_order?: number
  notes?: string | null
}

export interface CreateOrderServiceInput {
  service_date: string
  meal_period: MealPeriod
  ready_time?: string | null
  portion_count: number
  serving_style?: ServingStyle | null
  package_name?: string | null
  unit_price?: number | null
  service_amount?: number | null
  notes?: string | null
  menu_items?: CreateOrderMenuItemInput[]
}

export type UpdateOrderServiceInput = Partial<CreateOrderServiceInput>

function collectionPath(orderId: string): string {
  return `/orders/${encodeURIComponent(orderId)}/services`
}

function itemPath(orderId: string, serviceId: string): string {
  return `${collectionPath(orderId)}/${encodeURIComponent(serviceId)}`
}

export function listOrderServices(orderId: string): Promise<OrderService[]> {
  return apiRequest<OrderService[]>(collectionPath(orderId), { requiresAuth: true })
}

export function getOrderService(orderId: string, serviceId: string): Promise<OrderService> {
  return apiRequest<OrderService>(itemPath(orderId, serviceId), { requiresAuth: true })
}

export function createOrderService(
  orderId: string,
  input: CreateOrderServiceInput,
): Promise<OrderService> {
  return apiRequest<OrderService>(collectionPath(orderId), {
    method: 'POST',
    body: JSON.stringify(input),
    requiresAuth: true,
  })
}

export function updateOrderService(
  orderId: string,
  serviceId: string,
  input: UpdateOrderServiceInput,
): Promise<OrderService> {
  return apiRequest<OrderService>(itemPath(orderId, serviceId), {
    method: 'PATCH',
    body: JSON.stringify(input),
    requiresAuth: true,
  })
}

export function deleteOrderService(
  orderId: string,
  serviceId: string,
): Promise<{ id: string; deleted: true }> {
  return apiRequest<{ id: string; deleted: true }>(itemPath(orderId, serviceId), {
    method: 'DELETE',
    requiresAuth: true,
  })
}
