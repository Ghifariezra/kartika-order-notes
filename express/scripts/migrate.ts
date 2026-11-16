import { env } from "@/configs/env.config.js";
import { runMigrations } from "@/utils/migrate.js";

const applied = await runMigrations(env.DIRECT_URL);
console.log(
    applied.length ? `Migrasi diterapkan: ${applied.join(", ")}` : "Tidak ada migrasi baru",
);
