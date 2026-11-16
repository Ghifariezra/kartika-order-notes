import { expect } from "chai";
import { query } from "@/configs/neon.config.js";

describe("database (Neon test branch)", () => {
    it("001_init membuat dummy_init beserta data awalnya", async () => {
        const { rows } = await query<{ name: string }>("SELECT name FROM dummy_init");
        expect(rows.map((r) => r.name)).to.include("hello");
    });

    it("bisa query", async () => {
        const { rows } = await query<{ ok: number }>("SELECT 1 AS ok");
        expect(rows[0]?.ok).to.equal(1);
    });

    it("migrasi sudah diterapkan oleh global fixture", async () => {
        const { rows } = await query<{ name: string }>("SELECT name FROM schema_migrations");
        expect(rows.map((r) => r.name)).to.include("001_init.sql");
    });
});
