import { pgErrorCode } from "@tests/helpers/db.js";
import { expect } from "chai";
import { query } from "@/configs/neon.config.js";

const tableExists = async (name: string) => {
    const { rows } = await query<{ reg: string | null }>("SELECT to_regclass($1) AS reg", [
        `public.${name}`,
    ]);
    return rows[0]?.reg !== null;
};

describe("database (Neon test branch)", () => {
    it("bisa query", async () => {
        const { rows } = await query<{ ok: number }>("SELECT 1 AS ok");
        expect(rows[0]?.ok).to.equal(1);
    });

    it("semua migrasi sudah diterapkan oleh global fixture", async () => {
        const { rows } = await query<{ name: string }>("SELECT name FROM schema_migrations");
        expect(rows.map((r) => r.name)).to.include.members([
            "001_init.sql",
            "002_scratch_test.sql",
            "003_cleanup_test_tables.sql",
            "004_create_catering_schema.sql",
            "005_create_users_schema.sql",
            "006_create_auth_sessions_schema.sql",
        ]);
    });

    it("tabel uji coba sudah dihapus oleh migrasi 003", async () => {
        expect(await tableExists("dummy_init")).to.equal(false);
        expect(await tableExists("scratch_test")).to.equal(false);
    });

    it("skema catering sudah terbentuk", async () => {
        for (const t of [
            "users",
            "auth_sessions",
            "catering_orders",
            "order_services",
            "order_menu_items",
        ]) {
            expect(await tableExists(t), t).to.equal(true);
        }
    });

    it("provides a nullable user_id foreign key on catering_orders", async () => {
        const { rows } = await query<{ is_nullable: string }>(
            `SELECT is_nullable FROM information_schema.columns
             WHERE table_schema = 'public'
               AND table_name = 'catering_orders'
               AND column_name = 'user_id'`,
        );
        expect(rows[0]?.is_nullable).to.equal("YES");

        const { rows: constraints } = await query<{ name: string }>(
            `SELECT conname AS name
             FROM pg_constraint
             WHERE conname = 'fk_catering_orders_user'`,
        );
        expect(constraints.map((row) => row.name)).to.include("fk_catering_orders_user");
    });

    it("menolak alamat kosong (CHECK constraint)", async () => {
        const code = await pgErrorCode(
            query("INSERT INTO catering_orders (delivery_address) VALUES ($1)", ["   "]),
        );
        expect(code).to.equal("23514"); // check_violation
    });
});
