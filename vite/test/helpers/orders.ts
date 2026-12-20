import type { OrderMenuItem, OrderService } from '@/api/order-services'
import type { CateringOrder } from '@/api/orders'

export function makeMenuItem(overrides: Partial<OrderMenuItem> = {}): OrderMenuItem {
  return {
    id: 'm1',
    service_id: 's1',
    item_name: 'Rendang',
    quantity: null,
    quantity_unit: null,
    sort_order: 1,
    notes: null,
    created_at: '2026-12-01T00:00:00.000Z',
    ...overrides,
  }
}

export function makeService(overrides: Partial<OrderService> = {}): OrderService {
  return {
    id: 's1',
    order_id: '1',
    service_date: '2026-12-10',
    meal_period: 'siang',
    ready_time: null,
    portion_count: 25,
    serving_style: 'prasmanan',
    package_name: null,
    unit_price: null,
    service_amount: null,
    notes: null,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    menu_items: [],
    ...overrides,
  }
}

export function makeTestOrder(overrides: Partial<CateringOrder> = {}): CateringOrder {
  return {
    id: '1',
    user_id: '1',
    event_label: null,
    source_channel: null,
    delivery_address: 'Jl. Contoh No. 1',
    total_amount: null,
    notes: null,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    services: [],
    ...overrides,
  }
}
