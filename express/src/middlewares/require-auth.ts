import type { RequestHandler } from "express";
import { ForbiddenError, UnauthorizedError } from "@/errors/http-error.js";
import type { AuthUseCase } from "@/services/auth.service.js";
import { getAllowedOrigins } from "@/utils/allowed-origins.js";

/** Accepts a Bearer JWT or the signed HttpOnly cookie and stores its principal in response.locals.auth. */
export function requireAuth(service: Pick<AuthUseCase, "authenticate">): RequestHandler {
    const allowedOrigins = getAllowedOrigins();

    return async (request, response, next) => {
        const authorization = request.get("authorization");
        const match = authorization?.match(/^Bearer\s+(\S+)$/i);
        const cookieToken = (
            request.session as unknown as { access_token?: unknown } | null | undefined
        )?.access_token;
        const bearerToken = match?.[1];
        const accessToken =
            bearerToken ?? (typeof cookieToken === "string" ? cookieToken : undefined);

        if (!accessToken) {
            next(
                new UnauthorizedError(
                    "AUTHENTICATION_REQUIRED",
                    "Session atau Bearer token diperlukan",
                ),
            );
            return;
        }

        // Cookie-authenticated unsafe requests must carry an allowlisted Origin to prevent CSRF.
        // Server-to-server clients can continue using Bearer authentication without an Origin header.
        const usesCookie = !bearerToken && typeof cookieToken === "string";
        const isUnsafeMethod = !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());
        const origin = request.get("origin");
        if (usesCookie && isUnsafeMethod && (!origin || !allowedOrigins.has(origin))) {
            next(
                new ForbiddenError(
                    "UNTRUSTED_ORIGIN",
                    "Origin request tidak diizinkan atau tidak tersedia",
                ),
            );
            return;
        }

        try {
            response.locals.auth = await service.authenticate(accessToken);
            next();
        } catch (error) {
            next(error);
        }
    };
}
