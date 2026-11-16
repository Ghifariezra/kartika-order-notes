import { env } from "@/configs/env.config.js";
import { runMigrations } from "@/utils/migrate.js";

// Jalan SEKALI di proses utama, sebelum semua worker mulai
export async function mochaGlobalSetup() {
    if (env.NODE_ENV !== "test") {
        throw new Error(
            "Tes hanya boleh jalan lewat `npm test` (NODE_ENV=test) agar tidak menyentuh database utama.",
        );
    }
    const applied = await runMigrations(env.DIRECT_URL);
    console.log(
        applied.length
            ? `[setup] migrasi test branch: ${applied.join(", ")}`
            : "[setup] skema test branch sudah terbaru",
    );
}

// Jalan SEKALI setelah semua tes selesai
export async function mochaGlobalTeardown() {
    // Nanti: DELETE FROM orders WHERE customer_label LIKE '__test__%'
    console.log("[teardown] selesai");
}
