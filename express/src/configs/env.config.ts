import dotenv from "dotenv";
import { z } from "zod";
import { type EnvSchema, parsedEnv } from "@/schemas/configs/env.schema.js";
import { buildUrlConnection } from "@/utils/buildUrlConnection.js";

const nodeEnv = process.env.NODE_ENV ?? "development";
dotenv.config({ path: nodeEnv === "test" ? ".env.test" : ".env", quiet: true });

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
