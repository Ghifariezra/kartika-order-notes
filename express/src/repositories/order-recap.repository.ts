import type { Database } from "@/infrastructure/database.js";
import type { RecapQuery } from "@/schemas/services/orders/catering-orders.schema.js";

export interface MonthlyRecapAggregateRow {
    month: string;
    orders: number;
    portions: number;
    nominal: string;
    pagi: number;
    siang: number;
    malam: number;
    prasmanan: number;
    nasi_kotak: number;
    lainnya: number;
    tidak_disebutkan: number;
}

export interface OrderRecapRepository {
    getMonthlyAggregates(query: RecapQuery, ownerId: string): Promise<MonthlyRecapAggregateRow[]>;
}

interface RawMonthlyRecapAggregateRow {
    month: string;
    orders: number | string;
    portions: number | string;
    nominal: string | null;
    pagi: number | string;
    siang: number | string;
    malam: number | string;
    prasmanan: number | string;
    nasi_kotak: number | string;
    lainnya: number | string;
    tidak_disebutkan: number | string;
}

/** PostgreSQL repository for deterministic monthly catering order recaps. */
export class PgOrderRecapRepository implements OrderRecapRepository {
    constructor(private readonly database: Database) {}

    async getMonthlyAggregates(
        query: RecapQuery,
        ownerId: string,
    ): Promise<MonthlyRecapAggregateRow[]> {
        const result = await this.database.query<RawMonthlyRecapAggregateRow>(
            `WITH order_months AS (
                SELECT
                    o.id,
                    o.total_amount,
                    to_char(MIN(s.service_date), 'YYYY-MM') AS month
                FROM catering_orders o
                INNER JOIN order_services s ON s.order_id = o.id
                WHERE o.user_id = $1
                GROUP BY o.id, o.total_amount
                HAVING to_char(MIN(s.service_date), 'YYYY-MM') BETWEEN $2 AND $3
            ),
            order_totals AS (
                SELECT
                    month,
                    COUNT(*)::bigint AS orders,
                    COALESCE(SUM(COALESCE(total_amount, 0)), 0)::text AS nominal
                FROM order_months
                GROUP BY month
            ),
            service_totals AS (
                SELECT
                    om.month,
                    COALESCE(SUM(s.portion_count), 0)::bigint AS portions,
                    COALESCE(SUM(CASE WHEN s.meal_period = 'pagi' THEN s.portion_count ELSE 0 END), 0)::bigint AS pagi,
                    COALESCE(SUM(CASE WHEN s.meal_period = 'siang' THEN s.portion_count ELSE 0 END), 0)::bigint AS siang,
                    COALESCE(SUM(CASE WHEN s.meal_period = 'malam' THEN s.portion_count ELSE 0 END), 0)::bigint AS malam,
                    COALESCE(SUM(CASE WHEN s.serving_style = 'prasmanan' THEN s.portion_count ELSE 0 END), 0)::bigint AS prasmanan,
                    COALESCE(SUM(CASE WHEN s.serving_style = 'nasi_kotak' THEN s.portion_count ELSE 0 END), 0)::bigint AS nasi_kotak,
                    COALESCE(SUM(CASE WHEN s.serving_style = 'lainnya' THEN s.portion_count ELSE 0 END), 0)::bigint AS lainnya,
                    COALESCE(SUM(CASE WHEN s.serving_style IS NULL THEN s.portion_count ELSE 0 END), 0)::bigint AS tidak_disebutkan
                FROM order_months om
                INNER JOIN order_services s ON s.order_id = om.id
                GROUP BY om.month
            )
            SELECT
                ot.month,
                ot.orders,
                st.portions,
                ot.nominal,
                st.pagi,
                st.siang,
                st.malam,
                st.prasmanan,
                st.nasi_kotak,
                st.lainnya,
                st.tidak_disebutkan
            FROM order_totals ot
            INNER JOIN service_totals st ON st.month = ot.month
            ORDER BY ot.month ASC`,
            [ownerId, query.from, query.to],
        );

        return result.rows.map((row) => ({
            month: row.month,
            orders: Number(row.orders),
            portions: Number(row.portions),
            nominal: String(row.nominal ?? "0"),
            pagi: Number(row.pagi),
            siang: Number(row.siang),
            malam: Number(row.malam),
            prasmanan: Number(row.prasmanan),
            nasi_kotak: Number(row.nasi_kotak),
            lainnya: Number(row.lainnya),
            tidak_disebutkan: Number(row.tidak_disebutkan),
        }));
    }
}
