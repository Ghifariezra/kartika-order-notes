import type { EnvSchema } from "@/schemas/configs/env.schema.js";

export function buildUrlConnection(host: string, raw: EnvSchema): string {
    const url = new URL(`postgresql://${host}/${raw.DB_NEON}`);
    url.username = raw.USER_NEON;
    // WHATWG URL preserves literal percent signs in userinfo; encode them first
    // so credentials containing '%' remain valid percent-encoded URI components.
    url.password = raw.PASS_NEON.replace(/%/g, "%25");
    url.searchParams.set("sslmode", raw.SSL_NEON);
    url.searchParams.set("channel_binding", raw.CHANNEL_NEON);
    return url.toString();
}
