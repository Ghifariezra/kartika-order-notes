import type { Response } from "express";
import type { ErrorDetail } from "@/errors/http-error.js";

export function sendSuccess<T>(response: Response, statusCode: number, data: T): void {
    response.status(statusCode).json({ success: true, data });
}

export function sendError(
    response: Response,
    statusCode: number,
    code: string,
    message: string,
    details: ErrorDetail[] = [],
): void {
    response.status(statusCode).json({
        success: false,
        error: { code, message, details },
    });
}
