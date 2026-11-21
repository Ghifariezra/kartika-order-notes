import type { QueryExecutor } from "@/infrastructure/database.js";
import type { CreateOrderMenuItemInput } from "@/schemas/services/orders/order-menu-items.schema.js";

/** Shared SQL persistence for menu items, including default sort ordering. */
export async function insertOrderMenuItems(
    connection: QueryExecutor,
    serviceId: string,
    menuItems: readonly CreateOrderMenuItemInput[],
): Promise<void> {
    if (menuItems.length === 0) return;

    const params: unknown[] = [serviceId];
    const valueGroups = menuItems.map((item, index) => {
        const start = params.length + 1;
        params.push(
            item.item_name,
            item.quantity,
            item.quantity_unit,
            item.sort_order ?? index + 1,
            item.notes,
        );
        return `($1, $${start}, $${start + 1}, $${start + 2}, $${start + 3}, $${start + 4})`;
    });

    await connection.query(
        `INSERT INTO order_menu_items (
            service_id, item_name, quantity, quantity_unit, sort_order, notes
         ) VALUES ${valueGroups.join(", ")}`,
        params,
    );
}
