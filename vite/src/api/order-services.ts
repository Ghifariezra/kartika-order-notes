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

function collectionPath(orderId: string): string {
  return `/orders/${encodeURIComponent(orderId)}/services`
}

export function listOrderServices(orderId: string): Promise<OrderService[]> {
  return apiRequest<OrderService[]>(collectionPath(orderId), { requiresAuth: true })
}
