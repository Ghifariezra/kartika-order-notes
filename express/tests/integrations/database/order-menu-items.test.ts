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
let serviceId: string;

describe("order_menu_items", () => {
    before(async () => {
        serviceId = await insertService(await insertOrder(label));
    });
    after(() => cleanupOrders(label));

    it("menyimpan item dengan default sort_order dan quantity NULL", async () => {
        const { rows } = await query<{ sort_order: number; quantity: string | null }>(
            "INSERT INTO order_menu_items (service_id, item_name) VALUES ($1, 'Nasi Putih') RETURNING sort_order, quantity",
            [serviceId],
        );
        expect(rows[0]?.sort_order).to.equal(1);
        expect(rows[0]?.quantity).to.equal(null);
    });

    it("menyimpan quantity desimal sebagai string (NUMERIC)", async () => {
        const { rows } = await query<{ quantity: string }>(
            `INSERT INTO order_menu_items (service_id, item_name, quantity, quantity_unit)
             VALUES ($1, 'Es Dawet', 40.5, 'porsi') RETURNING quantity`,
            [serviceId],
        );
        expect(rows[0]?.quantity).to.equal("40.50");
    });

    it("menolak item_name kosong atau spasi saja", async () => {
        for (const name of ["", "   "]) {
            const code = await pgErrorCode(
                query("INSERT INTO order_menu_items (service_id, item_name) VALUES ($1, $2)", [
                    serviceId,
                    name,
                ]),
            );
            expect(code, `name="${name}"`).to.equal("23514");
        }
    });

    it("menolak quantity 0 atau negatif", async () => {
        for (const q of [0, -1]) {
            const code = await pgErrorCode(
                query(
                    "INSERT INTO order_menu_items (service_id, item_name, quantity) VALUES ($1, 'X', $2)",
                    [serviceId, q],
                ),
            );
            expect(code, `quantity=${q}`).to.equal("23514");
        }
    });

    it("menolak sort_order 0 atau negatif", async () => {
        for (const s of [0, -1]) {
            const code = await pgErrorCode(
                query(
                    "INSERT INTO order_menu_items (service_id, item_name, sort_order) VALUES ($1, 'X', $2)",
                    [serviceId, s],
                ),
            );
            expect(code, `sort_order=${s}`).to.equal("23514");
        }
    });

    it("menolak service_id yang tidak ada (FK)", async () => {
        const code = await pgErrorCode(
            query("INSERT INTO order_menu_items (service_id, item_name) VALUES ($1, 'X')", [
                MISSING_ID,
            ]),
        );
        expect(code).to.equal("23503");
    });

    it("ikut terhapus saat pesanan dihapus (CASCADE dua tingkat)", async () => {
        const tmpLabel = testLabel();
        const tmpOrder = await insertOrder(tmpLabel);
        const tmpService = await insertService(tmpOrder);
        await query(
            "INSERT INTO order_menu_items (service_id, item_name) VALUES ($1, 'Ayam Goreng')",
            [tmpService],
        );

        await query("DELETE FROM catering_orders WHERE id = $1", [tmpOrder]);

        const { rowCount } = await query("SELECT 1 FROM order_menu_items WHERE service_id = $1", [
            tmpService,
        ]);
        expect(rowCount).to.equal(0);
    });
});
