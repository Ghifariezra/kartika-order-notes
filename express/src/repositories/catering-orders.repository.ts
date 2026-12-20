import type { Database } from "@/infrastructure/database.js";
import { insertOrderMenuItems } from "@/repositories/order-menu-items.persistence.js";
import type {
    OrderServiceDbRow,
    OrderServiceRecord,
} from "@/repositories/order-services.persistence.js";
import { attachMenuItems, SERVICE_SELECT } from "@/repositories/order-services.persistence.js";
import type {
    CateringOrderRow,
    CreateCateringOrderInput,
    ListCateringOrdersQuery,
    UpdateCateringOrderInput,
} from "@/schemas/services/orders/catering-orders.schema.js";
import { escapeLike } from "@/utils/escape-like.js";
import { createPaginationMeta, type PaginationMeta } from "@/utils/pagination.js";

export type CateringOrderRecord = CateringOrderRow & {
    services: OrderServiceRecord[];
};

export type OrderPagination = PaginationMeta;

export interface CateringOrderListResult {
    items: CateringOrderRecord[];
    pagination: OrderPagination;
}

export interface CateringOrdersRepository {
    findAll(query: ListCateringOrdersQuery, ownerId?: string): Promise<CateringOrderListResult>;
    findById(orderId: string, ownerId: string): Promise<CateringOrderRecord | null>;
    /** Menyimpan header + services + menu_items dalam satu transaksi; gagal sebagian = rollback total. */
    create(input: CreateCateringOrderInput, ownerId: string): Promise<CateringOrderRecord>;
    /** Memperbarui kolom header pesanan milik owner; mengembalikan null jika tidak ada / bukan miliknya. */
    update(
        orderId: string,
        ownerId: string,
        input: UpdateCateringOrderInput,
    ): Promise<CateringOrderRecord | null>;
    /** Menghapus pesanan milik owner (cascade ke services & menu_items); false jika tidak ada / bukan miliknya. */
    delete(orderId: string, ownerId: string): Promise<boolean>;
}

const ORDER_SELECT = `
    SELECT
        o.id,
        o.user_id,
        o.event_label,
        o.source_channel,
        o.delivery_address,
        o.total_amount,
        o.notes,
        o.created_at,
        o.updated_at
    FROM catering_orders o
`;

function buildOrderFilters(
    query: ListCateringOrdersQuery,
    ownerId?: string,
): {
    where: string;
    params: unknown[];
} {
    const conditions: string[] = [];
    const params: unknown[] = [];
    const bind = (value: unknown): string => {
        params.push(value);
        return `$${params.length}`;
    };

    if (ownerId !== undefined) {
        conditions.push(`o.user_id = ${bind(ownerId)}`);
    }

    if (query.q) {
        const search = bind(`%${escapeLike(query.q)}%`);
        conditions.push(`(
            COALESCE(o.event_label, '') ILIKE ${search}
            OR o.delivery_address ILIKE ${search}
            OR EXISTS (
                SELECT 1
                FROM order_services search_service
                INNER JOIN order_menu_items search_item
                    ON search_item.service_id = search_service.id
                WHERE search_service.order_id = o.id
                  AND search_item.item_name ILIKE ${search}
            )
        )`);
    }

    if (query.source_channel) {
        conditions.push(`o.source_channel = ${bind(query.source_channel)}`);
    }

    const dateConditions: string[] = [];
    if (query.date_from) {
        dateConditions.push(`filter_service.service_date >= ${bind(query.date_from)}`);
    }
    if (query.date_to) {
        dateConditions.push(`filter_service.service_date <= ${bind(query.date_to)}`);
    }
    if (dateConditions.length > 0) {
        conditions.push(`EXISTS (
            SELECT 1
            FROM order_services filter_service
            WHERE filter_service.order_id = o.id
              AND ${dateConditions.join(" AND ")}
        )`);
    }

    return {
        where: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
        params,
    };
}

/** PostgreSQL repository for the catering-order collection. */
export class PgCateringOrdersRepository implements CateringOrdersRepository {
    constructor(private readonly database: Database) {}

    /** Batch-load services (+ menu items) untuk banyak order tanpa N+1. */
    private async loadServices(orderIds: string[]): Promise<Map<string, OrderServiceRecord[]>> {
        const servicesByOrder = new Map<string, OrderServiceRecord[]>();
        if (orderIds.length === 0) return servicesByOrder;

        const serviceResult = await this.database.query<OrderServiceDbRow>(
            `${SERVICE_SELECT}
             WHERE s.order_id = ANY($1::BIGINT[])
             ORDER BY s.order_id, s.service_date ASC,
                      CASE s.meal_period WHEN 'pagi' THEN 1 WHEN 'siang' THEN 2 ELSE 3 END,
                      s.id ASC`,
            [orderIds],
        );
        const services = await attachMenuItems(this.database, serviceResult.rows);

        for (const service of services) {
            const orderServices = servicesByOrder.get(service.order_id) ?? [];
            orderServices.push(service);
            servicesByOrder.set(service.order_id, orderServices);
        }
        return servicesByOrder;
    }

    async findAll(
        query: ListCateringOrdersQuery,
        ownerId?: string,
    ): Promise<CateringOrderListResult> {
        const filters = buildOrderFilters(query, ownerId);
        const where = filters.where;
        const countParams = filters.params;
        const pageParams = [...filters.params, query.limit, (query.page - 1) * query.limit];
        const limitPlaceholder = filters.params.length + 1;
        const offsetPlaceholder = filters.params.length + 2;

        const [countResult, orderResult] = await Promise.all([
            this.database.query<{ total: string }>(
                `SELECT COUNT(*)::text AS total
                 FROM catering_orders o
                 ${where}`,
                countParams,
            ),
            this.database.query<CateringOrderRow>(
                `${ORDER_SELECT}
                 ${where}
                 ORDER BY o.created_at DESC, o.id DESC
                 LIMIT $${limitPlaceholder} OFFSET $${offsetPlaceholder}`,
                pageParams,
            ),
        ]);

        const orderRows = orderResult.rows;
        const servicesByOrder = await this.loadServices(orderRows.map((order) => order.id));

        const total = Number(countResult.rows[0]?.total ?? 0);
        return {
            items: orderRows.map((order) => ({
                ...order,
                services: servicesByOrder.get(order.id) ?? [],
            })),
            pagination: createPaginationMeta(query.page, query.limit, total),
        };
    }

    async findById(orderId: string, ownerId: string): Promise<CateringOrderRecord | null> {
        const result = await this.database.query<CateringOrderRow>(
            `${ORDER_SELECT}
             WHERE o.id = $1 AND o.user_id = $2
             LIMIT 1`,
            [orderId, ownerId],
        );
        const order = result.rows[0];
        if (!order) return null;

        const servicesByOrder = await this.loadServices([order.id]);
        return { ...order, services: servicesByOrder.get(order.id) ?? [] };
    }

    async create(input: CreateCateringOrderInput, ownerId: string): Promise<CateringOrderRecord> {
        const orderId = await this.database.transaction(async (connection) => {
            const orderResult = await connection.query<{ id: string }>(
                `INSERT INTO catering_orders (
                    user_id, event_label, source_channel, delivery_address, total_amount, notes
                 ) VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING id`,
                [
                    ownerId,
                    input.event_label,
                    input.source_channel,
                    input.delivery_address,
                    input.total_amount,
                    input.notes,
                ],
            );
            const id = orderResult.rows[0]?.id;
            if (!id) throw new Error("Database tidak mengembalikan ID pesanan yang baru dibuat");

            for (const service of input.services) {
                const serviceResult = await connection.query<{ id: string }>(
                    `INSERT INTO order_services (
                        order_id, service_date, meal_period, ready_time, portion_count,
                        serving_style, package_name, unit_price, service_amount, notes
                     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                     RETURNING id`,
                    [
                        id,
                        service.service_date,
                        service.meal_period,
                        service.ready_time,
                        service.portion_count,
                        service.serving_style,
                        service.package_name,
                        service.unit_price,
                        service.service_amount,
                        service.notes,
                    ],
                );
                const serviceId = serviceResult.rows[0]?.id;
                if (!serviceId) {
                    throw new Error(
                        "Database tidak mengembalikan ID jadwal makan yang baru dibuat",
                    );
                }

                // sort_order kosong otomatis diisi index + 1 oleh insertOrderMenuItems.
                await insertOrderMenuItems(connection, serviceId, service.menu_items);
            }

            return id;
        });

        const created = await this.findById(orderId, ownerId);
        if (!created) throw new Error("Pesanan berhasil dibuat tetapi tidak dapat dibaca kembali");
        return created;
    }

    async update(
        orderId: string,
        ownerId: string,
        input: UpdateCateringOrderInput,
    ): Promise<CateringOrderRecord | null> {
        const sets: string[] = [];
        const params: unknown[] = [];

        const pushField = (column: string, value: unknown) => {
            if (value !== undefined) {
                params.push(value);
                sets.push(`${column} = $${params.length}`);
            }
        };

        pushField("event_label", input.event_label);
        pushField("source_channel", input.source_channel);
        pushField("delivery_address", input.delivery_address);
        pushField("total_amount", input.total_amount);
        pushField("notes", input.notes);

        if (sets.length === 0) {
            return this.findById(orderId, ownerId);
        }

        sets.push("updated_at = NOW()");
        params.push(orderId, ownerId);
        const idPlaceholder = params.length - 1;
        const ownerPlaceholder = params.length;

        const result = await this.database.query<{ id: string }>(
            `UPDATE catering_orders
             SET ${sets.join(", ")}
             WHERE id = $${idPlaceholder} AND user_id = $${ownerPlaceholder}
             RETURNING id`,
            params,
        );
        if (!result.rows[0]) return null;

        return this.findById(orderId, ownerId);
    }

    async delete(orderId: string, ownerId: string): Promise<boolean> {
        const result = await this.database.query<{ id: string }>(
            `DELETE FROM catering_orders
             WHERE id = $1 AND user_id = $2
             RETURNING id`,
            [orderId, ownerId],
        );
        return (result.rowCount ?? 0) > 0;
    }
}
