import type {
    OrderMenuItemRecord,
    OrderServiceRecord,
} from "@/repositories/order-services.repository.js";

export function makeOrderMenuItemRecord(
    overrides: Partial<OrderMenuItemRecord> = {},
): OrderMenuItemRecord {
    return {
        id: "100",
        service_id: "10",
        item_name: "Nasi Putih",
        quantity: null,
        quantity_unit: null,
        sort_order: 1,
        notes: null,
        created_at: new Date("2026-11-19T00:00:00.000Z"),
        ...overrides,
    };
}

export function makeOrderServiceRecord(
    overrides: Partial<OrderServiceRecord> = {},
): OrderServiceRecord {
    return {
        id: "10",
        order_id: "1",
        service_date: "2026-12-01",
        meal_period: "siang",
        ready_time: "12:00",
        portion_count: 50,
        serving_style: "prasmanan",
        package_name: null,
        unit_price: null,
        service_amount: null,
        notes: null,
        created_at: new Date("2026-11-19T00:00:00.000Z"),
        updated_at: new Date("2026-11-19T00:00:00.000Z"),
        menu_items: [],
        ...overrides,
    };
}
