import { cleanupOrders, pgErrorCode, testLabel } from "@tests/helpers/db.js";
import { expect } from "chai";
import { query } from "@/configs/neon.config.js";

const label = testLabel();

describe("catering_orders", () => {
    after(() => cleanupOrders(label));

    it("menyimpan pesanan valid dengan default timestamp", async () => {
        const { rows } = await query<{ id: string; created_at: Date; total_amount: string | null }>(
            `INSERT INTO catering_orders (event_label, delivery_address, source_channel, total_amount)
             VALUES ($1, 'Jl. Dummy No. 1', 'whatsapp', 2500000)
             RETURNING id, created_at, total_amount`,
            [label],
        );
        expect(rows[0]?.id).to.be.a("string");
        expect(rows[0]?.created_at).to.be.instanceOf(Date);
        expect(rows[0]?.total_amount).to.equal("2500000"); // BIGINT -> string
    });

    it("mengizinkan source_channel dan total_amount NULL", async () => {
        const code = await pgErrorCode(
            query(
                "INSERT INTO catering_orders (event_label, delivery_address) VALUES ($1, 'Jl. X')",
                [label],
            ),
        );
        expect(code).to.equal(null);
    });

    it("menolak source_channel di luar daftar", async () => {
        const code = await pgErrorCode(
            query(
                "INSERT INTO catering_orders (event_label, delivery_address, source_channel) VALUES ($1, 'Jl. X', 'telepon')",
                [label],
            ),
        );
        expect(code).to.equal("23514");
    });

    it("menolak total_amount negatif", async () => {
        const code = await pgErrorCode(
            query(
                "INSERT INTO catering_orders (event_label, delivery_address, total_amount) VALUES ($1, 'Jl. X', -1)",
                [label],
            ),
        );
        expect(code).to.equal("23514");
    });

    it("menolak delivery_address NULL", async () => {
        const code = await pgErrorCode(
            query("INSERT INTO catering_orders (event_label) VALUES ($1)", [label]),
        );
        expect(code).to.equal("23502"); // not_null_violation
    });

    it("menolak delivery_address berisi spasi saja", async () => {
        const code = await pgErrorCode(
            query("INSERT INTO catering_orders (event_label, delivery_address) VALUES ($1, '  ')", [
                label,
            ]),
        );
        expect(code).to.equal("23514");
    });
});
