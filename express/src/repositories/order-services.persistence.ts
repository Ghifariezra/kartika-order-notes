import type { QueryExecutor } from "@/infrastructure/database.js";
import type { OrderMenuItemRow } from "@/schemas/services/orders/order-menu-items.schema.js";
import type { OrderServiceRow } from "@/schemas/services/orders/order-services.schema.js";

export type OrderMenuItemRecord = OrderMenuItemRow;
export type OrderServiceRecord = Omit<OrderServiceRow, "service_date"> & {
    service_date: string;
    menu_items: OrderMenuItemRecord[];
};
export type OrderServiceDbRow = Omit<OrderServiceRecord, "menu_items">;

/** Shared SELECT projection keeps service serialization identical across order queries. */
export const SERVICE_SELECT = `
    SELECT
        s.id,
        s.order_id,
        to_char(s.service_date, 'YYYY-MM-DD') AS service_date,
        s.meal_period,
        to_char(s.ready_time, 'HH24:MI') AS ready_time,
        s.portion_count,
        s.serving_style,
        s.package_name,
        s.unit_price,
        s.service_amount,
        s.notes,
        s.created_at,
        s.updated_at
    FROM order_services s
`;

/** Batch-load menu items and attach them to their service without N+1 queries. */
export async function attachMenuItems(
    connection: QueryExecutor,
    services: OrderServiceDbRow[],
): Promise<OrderServiceRecord[]> {
    if (services.length === 0) return [];

    const serviceIds = services.map((service) => service.id);
    const result = await connection.query<OrderMenuItemRecord>(
        `SELECT id, service_id, item_name, quantity, quantity_unit, sort_order, notes, created_at
         FROM order_menu_items
         WHERE service_id = ANY($1::BIGINT[])
         ORDER BY service_id, sort_order, id`,
        [serviceIds],
    );

    const itemsByService = new Map<string, OrderMenuItemRecord[]>();
    for (const item of result.rows) {
        const items = itemsByService.get(item.service_id) ?? [];
        items.push(item);
        itemsByService.set(item.service_id, items);
    }

    return services.map((service) => ({
        ...service,
        menu_items: itemsByService.get(service.id) ?? [],
    }));
}
