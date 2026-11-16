import { randomUUID } from "node:crypto";
import { expect } from "chai";
import { query, withTransaction } from "@/configs/neon.config.js";

// Label unik per file, supaya aman saat tes jalan paralel di tabel yang sama
const tag = `__test__${randomUUID()}`;

describe("scratch_test (tabel sementara)", () => {
    after(async () => {
        await query("DELETE FROM scratch_test WHERE label LIKE $1", [`${tag}%`]);
    });

    it("insert lalu select", async () => {
        const { rows } = await query<{ id: string; qty: number }>(
            "INSERT INTO scratch_test (label, qty) VALUES ($1, $2) RETURNING id, qty",
            [`${tag}-a`, 3],
        );
        expect(rows[0]?.qty).to.equal(3);

        const found = await query("SELECT * FROM scratch_test WHERE label = $1", [`${tag}-a`]);
        expect(found.rowCount).to.equal(1);
    });

    it("menolak qty 0 (CHECK constraint)", async () => {
        const err = await query("INSERT INTO scratch_test (label, qty) VALUES ($1, 0)", [
            `${tag}-b`,
        ]).then(
            () => null,
            (e: unknown) => e as { code?: string },
        );
        expect(err?.code).to.equal("23514"); // check_violation
    });

    it("withTransaction rollback saat ada error", async () => {
        await withTransaction(async (client) => {
            await client.query("INSERT INTO scratch_test (label) VALUES ($1)", [`${tag}-c`]);
            throw new Error("sengaja gagal");
        }).catch(() => {});

        const found = await query("SELECT 1 FROM scratch_test WHERE label = $1", [`${tag}-c`]);
        expect(found.rowCount).to.equal(0);
    });
});
