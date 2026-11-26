import type { RequestHandler } from "express";
import { ForbiddenError } from "@/errors/http-error.js";
import { getAllowedOrigins } from "@/utils/allowed-origins.js";

/** Reject browser requests whose Origin is not explicitly allowlisted. */
export function requireTrustedOrigin(): RequestHandler {
    const allowedOrigins = getAllowedOrigins();

    return (request, _response, next) => {
        const origin = request.get("origin");
        if (origin && !allowedOrigins.has(origin)) {
            next(new ForbiddenError("UNTRUSTED_ORIGIN", "Origin request tidak diizinkan"));
            return;
        }
        next();
    };
}
