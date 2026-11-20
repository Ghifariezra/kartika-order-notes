import { cleanupOrdersByPrefix, testLabel } from "@tests/helpers/db.js";
import { loadRecap, loadValidOrders } from "@tests/helpers/fixtures.js";
import { seedOrder } from "@tests/helpers/seed.js";
import { expect } from "chai";
import { query } from "@/configs/neon.config.js";

const validTag = testLabel();
const recapTag = testLabel();

describe("fixtures di database", function () {
    this.timeout(60_000); // seed lewat jaringan ke Neon bisa lambat

    after(async () => {
        await cleanupOrdersByPrefix(validTag);
        await cleanupOrdersByPrefix(recapTag);
    });

    it("semua order valid bisa disimpan dengan jumlah jadwal dan menu yang sama", async () => {
        for (const { key, order } of loadValidOrders()) {
            const { orderId } = await seedOrder(order, `${validTag}:${key}`);

            const services = await query<{ n: string }>(
                "SELECT count(*) AS n FROM order_services WHERE order_id = $1",
                [orderId],
            );
            const items = await query<{ n: string }>(
                `SELECT count(*) AS n FROM order_menu_items
                 WHERE service_id IN (SELECT id FROM order_services WHERE order_id = $1)`,
                [orderId],
            );
            expect(Number(services.rows[0]?.n), `${key} services`).to.equal(order.services.length);
            expect(Number(items.rows[0]?.n), `${key} items`).to.equal(
                order.services.reduce((sum, s) => sum + s.menu_items.length, 0),
            );
        }
    });

    it("query rekap bulanan menghasilkan angka yang diharapkan", async () => {
        const recap = loadRecap();
        for (const { key, order } of recap.orders) await seedOrder(order, `${recapTag}:${key}`);

        // Pesanan dihitung ke bulan jadwal makan terawalnya (lihat 'assumptions' di recap.json)
        const { rows } = await query<{
            month: string;
            orders: string;
            portions: string;
            nominal: string;
        }>(
            `WITH per_order AS (
                 SELECT o.id,
                        o.total_amount,
                        min(s.service_date) AS first_date,
                        sum(s.portion_count) AS portions
                 FROM catering_orders o
                 JOIN order_services s ON s.order_id = o.id
                 WHERE starts_with(o.event_label, $1)
                 GROUP BY o.id
             )
             SELECT to_char(date_trunc('month', first_date), 'YYYY-MM') AS month,
                    count(*) AS orders,
                    sum(portions) AS portions,
                    coalesce(sum(total_amount), 0) AS nominal
             FROM per_order
             GROUP BY 1
             ORDER BY 1`,
            [recapTag],
        );

        expect(
            rows.map((r) => ({
                month: r.month,
                orders: Number(r.orders),
                portions: Number(r.portions),
                nominal: Number(r.nominal),
            })),
        ).to.deep.equal(recap.expected);
    });
});
