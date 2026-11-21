import { pool } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { insertOrderMenuItems } from "@/repositories/order-menu-items.persistence.js";
import type { OrderFx } from "./fixtures.js";

const database = new PostgresDatabase(pool);

export interface SeededOrder {
    orderId: string;
    serviceIds: string[];
}

// Menyimpan satu order beserta jadwal dan menunya dalam satu transaksi.
// eventLabel WAJIB diawali TEST_PREFIX supaya ikut dibersihkan teardown.
export async function seedOrder(order: OrderFx, eventLabel: string): Promise<SeededOrder> {
    return database.transaction(async (client) => {
        const created = await client.query<{ id: string }>(
            `INSERT INTO catering_orders (event_label, source_channel, delivery_address, total_amount, notes)
             VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [
                eventLabel,
                order.source_channel,
                order.delivery_address,
                order.total_amount,
                order.notes,
            ],
        );
        const orderId = created.rows[0]?.id as string;
        const serviceIds: string[] = [];

        for (const s of order.services) {
            const svc = await client.query<{ id: string }>(
                `INSERT INTO order_services
                   (order_id, service_date, meal_period, ready_time, portion_count,
                    serving_style, package_name, unit_price, service_amount, notes)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
                [
                    orderId,
                    s.service_date,
                    s.meal_period,
                    s.ready_time,
                    s.portion_count,
                    s.serving_style,
                    s.package_name,
                    s.unit_price,
                    s.service_amount,
                    s.notes,
                ],
            );
            const serviceId = svc.rows[0]?.id as string;
            serviceIds.push(serviceId);

            await insertOrderMenuItems(client, serviceId, s.menu_items);
        }
        return { orderId, serviceIds };
    });
}
