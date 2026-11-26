import fs from "node:fs";
import dotenv from "dotenv";
import { z } from "zod";
import { type EnvSchema, parsedEnv } from "@/schemas/configs/env.schema.js";
import { buildUrlConnection } from "@/utils/buildUrlConnection.js";

/**
 * Pilih file env berdasarkan mode:
 *   test        -> .env.test  (branch Neon `test`, hanya untuk mocha; ENV_FILE sengaja diabaikan)
 *   development -> .env.dev   (branch Neon `deployment`; fallback ke .env bila .env.dev tidak ada)
 *   production  -> .env       (di hosting biasanya tidak ada file, semua dari environment variables)
 * ENV_FILE dapat dipakai untuk meng-override selain mode test.
 */
function resolveEnvFile(mode: string): string {
    if (mode === "test") return ".env.test";
    if (process.env.ENV_FILE) return process.env.ENV_FILE;
    if (mode === "development" && fs.existsSync(".env.dev")) return ".env.dev";
    return ".env";
}

const nodeEnv = process.env.NODE_ENV ?? "development";
dotenv.config({ path: resolveEnvFile(nodeEnv), quiet: true });

const parsed = parsedEnv(nodeEnv);
if (!parsed.success) {
    console.error(`Konfigurasi .env tidak valid:\n${z.prettifyError(parsed.error)}`);
    process.exit(1);
}
const raw = parsed.data;

export const env: EnvSchema & { DATABASE_URL: string; DIRECT_URL: string } = {
    ...raw,
    DATABASE_URL: buildUrlConnection(raw.POLLER_NEON, raw), // pooled: untuk aplikasi
    DIRECT_URL: buildUrlConnection(raw.POLLER_NEON.replace("-pooler", ""), raw), // direct: untuk migrasi
};
