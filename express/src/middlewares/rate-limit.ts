import type { RequestHandler } from "express";
import { type Options, rateLimit } from "express-rate-limit";
import { sendError } from "@/utils/http-response.js";

export type RateLimiterOptions = Partial<Options> & { windowMs: number; limit: number };

// Dibaca saat request (bukan saat modul dimuat) agar konsisten dengan app.factory.
const skipInTest = () => process.env.NODE_ENV === "test";

/** Limiter dasar: memakai format error API yang sama dan header RateLimit standar. */
export function createRateLimiter(options: RateLimiterOptions): RequestHandler {
    return rateLimit({
        standardHeaders: "draft-7",
        legacyHeaders: false,
        handler: (_request, response) => {
            sendError(response, 429, "RATE_LIMITED", "Terlalu banyak permintaan, coba lagi nanti");
        },
        ...options,
    });
}

/** Batas longgar untuk seluruh /api/v1 sebagai pengaman umum. */
export function createGlobalRateLimiter(): RequestHandler {
    return createRateLimiter({
        windowMs: 15 * 60_000,
        limit: 300,
        skip: (request) => skipInTest() || request.path.startsWith("/health"),
    });
}

export interface AuthRateLimiters {
    signIn: RequestHandler;
    signUp: RequestHandler;
}

/**
 * Satu instance signIn dipakai bersama oleh /signin dan /login supaya keduanya berbagi counter.
 * Login yang berhasil tidak dihitung, jadi user sah tidak terkunci.
 */
export function createAuthRateLimiters(): AuthRateLimiters {
    return {
        signIn: createRateLimiter({
            windowMs: 15 * 60_000,
            limit: 10,
            skipSuccessfulRequests: true,
            skip: skipInTest,
        }),
        signUp: createRateLimiter({ windowMs: 60 * 60_000, limit: 5, skip: skipInTest }),
    };
}
