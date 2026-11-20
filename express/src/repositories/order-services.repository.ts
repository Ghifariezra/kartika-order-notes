import type { Database, QueryExecutor } from "@/infrastructure/database.js";
import { insertOrderMenuItems } from "@/repositories/order-menu-items.persistence.js";
import type { OrderMenuItemRow } from "@/schemas/services/orders/order-menu-items.schema.js";
import type {
    CreateOrderServiceInput,
    OrderServiceRow,
    UpdateOrderServiceInput,
} from "@/schemas/services/orders/order-services.schema.js";

export type OrderMenuItemRecord = OrderMenuItemRow;
export type OrderServiceRecord = Omit<OrderServiceRow, "service_date"> & {
    service_date: string;
    menu_items: OrderMenuItemRecord[];
};

export interface OrderServicesRepository {
    orderExists(orderId: string): Promise<boolean>;
    findAllByOrderId(orderId: string): Promise<OrderServiceRecord[]>;
    findById(orderId: string, serviceId: string): Promise<OrderServiceRecord | null>;
    create(orderId: string, input: CreateOrderServiceInput): Promise<OrderServiceRecord>;
    update(
        orderId: string,
        serviceId: string,
        input: UpdateOrderServiceInput,
    ): Promise<OrderServiceRecord | null>;
    delete(orderId: string, serviceId: string): Promise<boolean>;
}

type OrderServiceDbRow = Omit<OrderServiceRecord, "menu_items">;

const SERVICE_SELECT = `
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

/** PostgreSQL implementation of the order-services repository contract. */
export class PgOrderServicesRepository implements OrderServicesRepository {
    constructor(private readonly database: Database) {}

    async orderExists(orderId: string): Promise<boolean> {
        const result = await this.database.query<{ id: string }>(
            "SELECT id FROM catering_orders WHERE id = $1 LIMIT 1",
            [orderId],
        );
        return result.rows.length > 0;
    }

    async findAllByOrderId(orderId: string): Promise<OrderServiceRecord[]> {
        const result = await this.database.query<OrderServiceDbRow>(
            `${SERVICE_SELECT}
             WHERE s.order_id = $1
             ORDER BY s.service_date ASC,
                      CASE s.meal_period WHEN 'pagi' THEN 1 WHEN 'siang' THEN 2 ELSE 3 END,
                      s.id ASC`,
            [orderId],
        );

        return this.attachMenuItems(this.database, result.rows);
    }

    async findById(orderId: string, serviceId: string): Promise<OrderServiceRecord | null> {
        const result = await this.database.query<OrderServiceDbRow>(
            `${SERVICE_SELECT}
             WHERE s.order_id = $1 AND s.id = $2
             LIMIT 1`,
            [orderId, serviceId],
        );
        const rows = await this.attachMenuItems(this.database, result.rows);
        return rows[0] ?? null;
    }

    async create(orderId: string, input: CreateOrderServiceInput): Promise<OrderServiceRecord> {
        const serviceId = await this.database.transaction(async (connection) => {
            const result = await connection.query<{ id: string }>(
                `INSERT INTO order_services (
                    order_id, service_date, meal_period, ready_time, portion_count,
                    serving_style, package_name, unit_price, service_amount, notes
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING id`,
                [
                    orderId,
                    input.service_date,
                    input.meal_period,
                    input.ready_time,
                    input.portion_count,
                    input.serving_style,
                    input.package_name,
                    input.unit_price,
                    input.service_amount,
                    input.notes,
                ],
            );

            const id = result.rows[0]?.id;
            if (!id)
                throw new Error("Database tidak mengembalikan ID order service yang baru dibuat");

            await insertOrderMenuItems(connection, id, input.menu_items);
            return id;
        });

        const created = await this.findById(orderId, serviceId);
        if (!created)
            throw new Error("Order service berhasil dibuat tetapi tidak dapat dibaca kembali");
        return created;
    }

    async update(
        orderId: string,
        serviceId: string,
        input: UpdateOrderServiceInput,
    ): Promise<OrderServiceRecord | null> {
        const updated = await this.database.transaction(async (connection) => {
            const existing = await connection.query<{ id: string }>(
                `SELECT id FROM order_services
                 WHERE order_id = $1 AND id = $2
                 FOR UPDATE`,
                [orderId, serviceId],
            );
            if (existing.rows.length === 0) return false;

            const columns: Array<{
                key: keyof Omit<UpdateOrderServiceInput, "menu_items">;
                column: string;
            }> = [
                { key: "service_date", column: "service_date" },
                { key: "meal_period", column: "meal_period" },
                { key: "ready_time", column: "ready_time" },
                { key: "portion_count", column: "portion_count" },
                { key: "serving_style", column: "serving_style" },
                { key: "package_name", column: "package_name" },
                { key: "unit_price", column: "unit_price" },
                { key: "service_amount", column: "service_amount" },
                { key: "notes", column: "notes" },
            ];

            const values: unknown[] = [];
            const assignments: string[] = [];
            for (const field of columns) {
                const value = input[field.key];
                if (value === undefined) continue;
                values.push(value);
                assignments.push(`${field.column} = $${values.length + 2}`);
            }

            if (assignments.length > 0) {
                await connection.query(
                    `UPDATE order_services
                     SET ${assignments.join(", ")}, updated_at = CURRENT_TIMESTAMP
                     WHERE order_id = $1 AND id = $2`,
                    [orderId, serviceId, ...values],
                );
            }

            if (input.menu_items !== undefined) {
                await connection.query("DELETE FROM order_menu_items WHERE service_id = $1", [
                    serviceId,
                ]);
                await insertOrderMenuItems(connection, serviceId, input.menu_items);
                if (assignments.length === 0) {
                    await connection.query(
                        "UPDATE order_services SET updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND order_id = $2",
                        [serviceId, orderId],
                    );
                }
            }

            return true;
        });

        if (!updated) return null;
        return this.findById(orderId, serviceId);
    }

    async delete(orderId: string, serviceId: string): Promise<boolean> {
        const result = await this.database.query<{ id: string }>(
            `DELETE FROM order_services
             WHERE order_id = $1 AND id = $2
             RETURNING id`,
            [orderId, serviceId],
        );
        // order_menu_items are deleted by the FK ON DELETE CASCADE in migration 004.
        return result.rows.length > 0;
    }

    private async attachMenuItems(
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
}
