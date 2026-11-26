import { z } from "zod";

const envSchema = z
    .object({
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
        AUTH_JWT_SECRET: z.string().optional(),
        COOKIE_SESSION_KEYS: z.string().optional(),
        // Membuka route Users/Orders tanpa autentikasi di luar mode test (mis. untuk Postman di branch `deployment`).
        // Dilarang di production.
        ENABLE_OPEN_API: z.enum(["true", "false"]).default("false"),
    })
    .superRefine((value, context) => {
        if (value.AUTH_JWT_SECRET !== undefined && value.AUTH_JWT_SECRET.length < 32) {
            context.addIssue({
                code: "custom",
                path: ["AUTH_JWT_SECRET"],
                message: "minimal 32 karakter",
            });
        }

        if (value.COOKIE_SESSION_KEYS !== undefined) {
            const keys = value.COOKIE_SESSION_KEYS.split(",").map((key) => key.trim());
            if (keys.length === 0 || keys.some((key) => key.length < 32)) {
                context.addIssue({
                    code: "custom",
                    path: ["COOKIE_SESSION_KEYS"],
                    message: "setiap key harus memiliki minimal 32 karakter",
                });
            }
        }

        if (value.NODE_ENV === "production" && value.ENABLE_OPEN_API === "true") {
            context.addIssue({
                code: "custom",
                path: ["ENABLE_OPEN_API"],
                message: "tidak boleh true pada production",
            });
        }

        if (value.NODE_ENV === "production") {
            if (!value.AUTH_JWT_SECRET || value.AUTH_JWT_SECRET.length < 32) {
                context.addIssue({
                    code: "custom",
                    path: ["AUTH_JWT_SECRET"],
                    message: "wajib diisi minimal 32 karakter pada production",
                });
            }
            if (!value.COOKIE_SESSION_KEYS) {
                context.addIssue({
                    code: "custom",
                    path: ["COOKIE_SESSION_KEYS"],
                    message: "wajib diisi pada production",
                });
            }
        }
    });

type EnvSchema = z.infer<typeof envSchema>;
const parsedEnv = (nodeEnv: string) => envSchema.safeParse({ ...process.env, NODE_ENV: nodeEnv });

export type { EnvSchema };
export { envSchema, parsedEnv };
