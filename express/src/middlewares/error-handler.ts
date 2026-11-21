import type { ErrorRequestHandler } from "express";
import { HttpError } from "@/errors/http-error.js";
import { sendError } from "@/utils/http-response.js";

interface PostgresErrorLike {
    code?: string;
}

function isPostgresError(error: unknown): error is PostgresErrorLike {
    return typeof error === "object" && error !== null && "code" in error;
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
    if (response.headersSent) {
        next(error);
        return;
    }

    if (error instanceof HttpError) {
        sendError(response, error.statusCode, error.code, error.message, error.details);
        return;
    }

    // Last line of defence for constraints that are not represented by request validation.
    if (isPostgresError(error)) {
        const statusByCode: Record<string, number> = {
            "23502": 400, // not_null_violation
            "23503": 400, // foreign_key_violation
            "23505": 409, // unique_violation
            "23514": 400, // check_violation
            "22P02": 400, // invalid_text_representation
            "22001": 400, // string_data_right_truncation
        };
        const statusCode = error.code ? statusByCode[error.code] : undefined;
        if (statusCode) {
            sendError(
                response,
                statusCode,
                "DATABASE_CONSTRAINT_ERROR",
                "Data tidak memenuhi aturan database",
            );
            return;
        }
    }

    // express.json() throws SyntaxError with status=400 for malformed JSON.
    if (error instanceof SyntaxError && "status" in error && error.status === 400) {
        sendError(response, 400, "INVALID_JSON", "Format JSON tidak valid");
        return;
    }

    console.error("[http] unhandled request error:", error);
    sendError(response, 500, "INTERNAL_ERROR", "Terjadi kesalahan pada server");
};
