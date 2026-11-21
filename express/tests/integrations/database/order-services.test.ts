import {
    cleanupOrders,
    insertOrder,
    insertService,
    MISSING_ID,
    pgErrorCode,
    testLabel,
} from "@tests/helpers/db.js";
import { expect } from "chai";
import { query } from "@/configs/neon.config.js";

const label = testLabel();
let orderId: string;

const insertWith = (columns: string, values: string) =>
    query(
        `INSERT INTO order_services (order_id, service_date, portion_count, ${columns})
         VALUES ($1, '2026-12-01', 10, ${values})`,
        [orderId],
    );

describe("order_services", () => {
    before(async () => {
        orderId = await insertOrder(label);
    });
    after(() => cleanupOrders(label));

    it("menyimpan jadwal makan valid beserta ready_time", async () => {
        const { rows } = await query<{ ready_time: string; unit_price: string }>(
            `INSERT INTO order_services
               (order_id, service_date, meal_period, ready_time, portion_count, serving_style, unit_price)
             VALUES ($1, '2026-12-01', 'malam', '18:00', 100, 'prasmanan', 35000)
             RETURNING ready_time, unit_price`,
            [orderId],
        );
        expect(rows[0]?.ready_time).to.equal("18:00:00");
        expect(rows[0]?.unit_price).to.equal("35000");
    });

    it("mengizinkan beberapa jadwal pada satu pesanan", async () => {
        await insertService(orderId);
        await insertService(orderId);
        const { rows } = await query<{ n: string }>(
            "SELECT count(*) AS n FROM order_services WHERE order_id = $1",
            [orderId],
        );
        expect(Number(rows[0]?.n)).to.be.at.least(2);
    });

    it("menolak meal_period di luar pagi/siang/malam", async () => {
        expect(await pgErrorCode(insertWith("meal_period", "'subuh'"))).to.equal("23514");
    });

    it("menolak meal_period NULL", async () => {
        const code = await pgErrorCode(
            query(
                "INSERT INTO order_services (order_id, service_date, portion_count) VALUES ($1, '2026-12-01', 10)",
                [orderId],
            ),
        );
        expect(code).to.equal("23502");
    });

    it("menolak portion_count 0 atau negatif", async () => {
        for (const n of [0, -5]) {
            const code = await pgErrorCode(
                query(
                    "INSERT INTO order_services (order_id, service_date, meal_period, portion_count) VALUES ($1, '2026-12-01', 'siang', $2)",
                    [orderId, n],
                ),
            );
            expect(code, `portion_count=${n}`).to.equal("23514");
        }
    });

    it("menolak serving_style tidak dikenal", async () => {
        expect(
            await pgErrorCode(insertWith("meal_period, serving_style", "'siang', 'buffet'")),
        ).to.equal("23514");
    });

    it("menolak unit_price dan service_amount negatif", async () => {
        expect(await pgErrorCode(insertWith("meal_period, unit_price", "'siang', -1"))).to.equal(
            "23514",
        );
        expect(
            await pgErrorCode(insertWith("meal_period, service_amount", "'siang', -1")),
        ).to.equal("23514");
    });

    it("menolak order_id yang tidak ada (FK)", async () => {
        const code = await pgErrorCode(
            query(
                "INSERT INTO order_services (order_id, service_date, meal_period, portion_count) VALUES ($1, '2026-12-01', 'siang', 10)",
                [MISSING_ID],
            ),
        );
        expect(code).to.equal("23503");
    });

    it("ikut terhapus saat pesanan dihapus (CASCADE)", async () => {
        const tmpLabel = testLabel();
        const tmpOrder = await insertOrder(tmpLabel);
        await insertService(tmpOrder);

        await query("DELETE FROM catering_orders WHERE id = $1", [tmpOrder]);

        const { rowCount } = await query("SELECT 1 FROM order_services WHERE order_id = $1", [
            tmpOrder,
        ]);
        expect(rowCount).to.equal(0);
    });
});
