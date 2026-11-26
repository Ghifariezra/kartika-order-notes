import fs from "node:fs";
import dotenv from "dotenv";
import { env } from "@/configs/env.config.js";
import { closePool, query } from "@/configs/neon.config.js";
import { runMigrations } from "@/utils/migrate.js";

// Semua data tes wajib diberi event_label berawalan ini agar bisa dibersihkan
export const TEST_PREFIX = "__test__";

// Identitas target DB: endpoint (tanpa -pooler) + nama database
const target = (host: string, db: string) => `${host.replace("-pooler", "")}/${db}`;

// Branch yang tidak boleh sama dengan branch test: production (.env) dan deployment (.env.dev)
const PROTECTED_ENV_FILES = [".env", ".env.dev"];

function assertNotMainDatabase() {
    if (env.NODE_ENV !== "test") {
        throw new Error(
            "Tes hanya boleh jalan lewat `pnpm test` (NODE_ENV=test) agar tidak menyentuh database utama.",
        );
    }

    // File env non-test (production lokal & deployment/dev) tidak boleh menunjuk ke database yang sama.
    // File yang tidak ada (mis. di CI) dilewati.
    for (const file of PROTECTED_ENV_FILES) {
        if (!fs.existsSync(file)) continue;

        const other = dotenv.parse(fs.readFileSync(file));
        if (!other.POLLER_NEON || !other.DB_NEON) continue;

        if (target(env.POLLER_NEON, env.DB_NEON) === target(other.POLLER_NEON, other.DB_NEON)) {
            throw new Error(
                `Target database di .env.test SAMA dengan ${file}. Tes dibatalkan agar database lain tidak tersentuh. ` +
                    "Periksa POLLER_NEON dan DB_NEON di .env.test.",
            );
        }
    }
}

// Jalan SEKALI di proses utama, sebelum semua worker mulai
export async function mochaGlobalSetup() {
    assertNotMainDatabase();

    const applied = await runMigrations(env.DIRECT_URL);
    console.log(
        applied.length
            ? `[setup] migrasi test branch: ${applied.join(", ")}`
            : "[setup] skema test branch sudah terbaru",
    );
}

// Jalan SEKALI setelah semua tes selesai
export async function mochaGlobalTeardown() {
    assertNotMainDatabase(); // jaga-jaga sebelum DELETE apa pun

    // order_services dan order_menu_items ikut terhapus lewat ON DELETE CASCADE
    const orders = await query("DELETE FROM catering_orders WHERE left(event_label, $1) = $2", [
        TEST_PREFIX.length,
        TEST_PREFIX,
    ]);
    const users = await query("DELETE FROM users WHERE left(email, $1) = $2", [
        TEST_PREFIX.length,
        TEST_PREFIX,
    ]);
    await closePool();
    console.log(
        `[teardown] selesai, ${orders.rowCount ?? 0} pesanan dan ` +
            `${users.rowCount ?? 0} user tes dihapus`,
    );
}
