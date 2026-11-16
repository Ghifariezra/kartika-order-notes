import type { EnvSchema } from "@/schemas/configs/env.schema.js";

export function buildUrlConnection(host: string, raw: EnvSchema): string {
    const url = new URL(`postgresql://${host}/${raw.DB_NEON}`);
    url.username = raw.USER_NEON;
    url.password = raw.PASS_NEON;
    url.searchParams.set("sslmode", raw.SSL_NEON);
    url.searchParams.set("channel_binding", raw.CHANNEL_NEON);
    return url.toString();
}
