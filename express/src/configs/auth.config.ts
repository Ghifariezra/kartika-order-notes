import { env } from "@/configs/env.config.js";

const DEVELOPMENT_JWT_SECRET = "kartika-development-jwt-secret-change-before-deploy";
const DEVELOPMENT_COOKIE_KEY = "kartika-development-cookie-signing-key-change-before-deploy";

export const AUTH_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const AUTH_JWT_ISSUER = "kartika-order-notes-api";
export const AUTH_JWT_AUDIENCE = "kartika-order-notes-client";
export const AUTH_COOKIE_NAME = "kartika_session";

export interface AuthConfig {
    jwtSecret: string;
    cookieSessionKeys: string[];
    cookieSecure: boolean;
    cookieSameSite: "lax" | "none";
}

/**
 * Resolve auth configuration from the validated environment snapshot.
 * Runtime changes to process.env.NODE_ENV must not alter application secrets.
 */
export function getAuthConfig(): AuthConfig {
    const isProduction = env.NODE_ENV === "production";

    const jwtSecret = env.AUTH_JWT_SECRET ?? (isProduction ? "" : DEVELOPMENT_JWT_SECRET);

    const configuredKeys = env.COOKIE_SESSION_KEYS;

    const cookieSessionKeys = configuredKeys
        ? configuredKeys
              .split(",")
              .map((key) => key.trim())
              .filter(Boolean)
        : isProduction
          ? []
          : [DEVELOPMENT_COOKIE_KEY];

    if (jwtSecret.length < 32) {
        throw new Error("AUTH_JWT_SECRET wajib diisi minimal 32 karakter");
    }

    if (cookieSessionKeys.length === 0 || cookieSessionKeys.some((key) => key.length < 32)) {
        throw new Error("COOKIE_SESSION_KEYS wajib berisi key minimal 32 karakter");
    }

    return {
        jwtSecret,
        cookieSessionKeys,
        cookieSecure: isProduction,
        cookieSameSite: isProduction ? "none" : "lax",
    };
}
