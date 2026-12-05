import type { Database } from "@/infrastructure/database.js";
import type {
    OrderServiceDbRow,
    OrderServiceRecord,
} from "@/repositories/order-services.persistence.js";
import { attachMenuItems, SERVICE_SELECT } from "@/repositories/order-services.persistence.js";
import type {
    CateringOrderRow,
    ListCateringOrdersQuery,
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
}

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

/** PostgreSQL read repository for the paginated catering-order collection. */
export class PgCateringOrdersRepository implements CateringOrdersRepository {
    constructor(private readonly database: Database) {}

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
                `SELECT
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
                 ${where}
                 ORDER BY o.created_at DESC, o.id DESC
                 LIMIT $${limitPlaceholder} OFFSET $${offsetPlaceholder}`,
                pageParams,
            ),
        ]);

        const orderRows = orderResult.rows;
        const orderIds = orderRows.map((order) => order.id);
        const servicesByOrder = new Map<string, OrderServiceRecord[]>();

        if (orderIds.length > 0) {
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
        }

        const total = Number(countResult.rows[0]?.total ?? 0);
        return {
            items: orderRows.map((order) => ({
                ...order,
                services: servicesByOrder.get(order.id) ?? [],
            })),
            pagination: createPaginationMeta(query.page, query.limit, total),
        };
    }
}
