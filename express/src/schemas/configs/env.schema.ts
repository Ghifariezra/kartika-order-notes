import { z } from "zod";

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    USER_NEON: z
        .string()
        .regex(/^[\w.-]+$/, "tidak boleh mengandung koma atau spasi")
        .min(1),
    PASS_NEON: z.string().min(1),
    POLLER_NEON: z
        .string()
        .min(1)
        .refine(
            (v) => v.includes("-pooler"),
            "harus hostname pooled lengkap, mis. ep-xxx-pooler.region.aws.neon.tech",
        ),
    DB_NEON: z
        .string()
        .regex(/^[\w.-]+$/, "tidak boleh mengandung koma atau spasi")
        .min(1),
    SSL_NEON: z.string().default("verify-full"),
    CHANNEL_NEON: z.string().default("require"),
    AI_SERVICE_URL: z.string().default("http://localhost:8000"),
    AI_INTERNAL_KEY: z.string().default(""),
});

type EnvSchema = z.infer<typeof envSchema>;
const parsedEnv = (nodeEnv: string) => envSchema.safeParse({ ...process.env, NODE_ENV: nodeEnv });

export type { EnvSchema };
export { envSchema, parsedEnv };
