import { expect } from "chai";
import { envSchema } from "@/schemas/configs/env.schema.js";
import { buildUrlConnection } from "@/utils/buildUrlConnection.js";

const validEnvironment = {
    USER_NEON: "app_user",
    PASS_NEON: "secret",
    POLLER_NEON: "ep-example-pooler.us-east-2.aws.neon.tech",
    DB_NEON: "catering_db",
};

describe("environment schema and connection URL", () => {
    it("applies documented defaults and coerces a numeric PORT string", () => {
        const parsed = envSchema.parse({ ...validEnvironment, PORT: "4500" });

        expect(parsed.NODE_ENV).to.equal("development");
        expect(parsed.PORT).to.equal(4500);
        expect(parsed.SSL_NEON).to.equal("verify-full");
        expect(parsed.CHANNEL_NEON).to.equal("require");
        expect(parsed.AI_SERVICE_URL).to.equal("http://localhost:8000");
        expect(parsed.AI_INTERNAL_KEY).to.equal("");
        expect(parsed.ENABLE_OPEN_API).to.equal("false");
    });

    it("allows ENABLE_OPEN_API outside production but never in production", () => {
        expect(
            envSchema.safeParse({ ...validEnvironment, ENABLE_OPEN_API: "true" }).success,
        ).to.equal(true);
        expect(
            envSchema.safeParse({ ...validEnvironment, ENABLE_OPEN_API: "yes" }).success,
        ).to.equal(false);

        const productionWithOpenApi = envSchema.safeParse({
            ...validEnvironment,
            NODE_ENV: "production",
            AUTH_JWT_SECRET: "production-jwt-secret-at-least-32-characters",
            COOKIE_SESSION_KEYS: "production-cookie-signing-key-at-least-32-characters",
            ENABLE_OPEN_API: "true",
        });
        expect(productionWithOpenApi.success).to.equal(false);
    });

    it("rejects invalid PORT equivalence classes and boundaries", () => {
        for (const PORT of ["0", "-1", "1.5", "abc"]) {
            expect(
                envSchema.safeParse({ ...validEnvironment, PORT }).success,
                `PORT=${PORT}`,
            ).to.equal(false);
        }
        expect(envSchema.safeParse({ ...validEnvironment, PORT: "1" }).success).to.equal(true);
    });

    it("rejects incomplete credentials and unsafe username/database tokens", () => {
        expect(envSchema.safeParse({ ...validEnvironment, PASS_NEON: "" }).success).to.equal(false);
        expect(
            envSchema.safeParse({ ...validEnvironment, USER_NEON: "user,other" }).success,
        ).to.equal(false);
        expect(envSchema.safeParse({ ...validEnvironment, DB_NEON: "db name" }).success).to.equal(
            false,
        );
        expect(
            envSchema.safeParse({
                ...validEnvironment,
                POLLER_NEON: "ep-example.region.aws.neon.tech",
            }).success,
        ).to.equal(false);
    });

    it("encodes credentials and includes SSL/channel-binding parameters in the URL", () => {
        const raw = envSchema.parse({ ...validEnvironment, PASS_NEON: "p@ss:/?#%" });
        const connection = new URL(buildUrlConnection(raw.POLLER_NEON, raw));

        expect(connection.protocol).to.equal("postgresql:");
        expect(connection.hostname).to.equal(raw.POLLER_NEON);
        expect(connection.pathname).to.equal("/catering_db");
        expect(decodeURIComponent(connection.password)).to.equal("p@ss:/?#%");
        expect(connection.searchParams.get("sslmode")).to.equal("verify-full");
        expect(connection.searchParams.get("channel_binding")).to.equal("require");
    });
    it("requires strong JWT and cookie signing secrets in production", () => {
        const missingSecrets = envSchema.safeParse({ ...validEnvironment, NODE_ENV: "production" });
        expect(missingSecrets.success).to.equal(false);

        const strongSecrets = envSchema.safeParse({
            ...validEnvironment,
            NODE_ENV: "production",
            AUTH_JWT_SECRET: "production-jwt-secret-at-least-32-characters",
            COOKIE_SESSION_KEYS: "production-cookie-signing-key-at-least-32-characters",
        });
        expect(strongSecrets.success).to.equal(true);

        const weakSecrets = envSchema.safeParse({
            ...validEnvironment,
            NODE_ENV: "production",
            AUTH_JWT_SECRET: "short",
            COOKIE_SESSION_KEYS: "short",
        });
        expect(weakSecrets.success).to.equal(false);
    });
});
