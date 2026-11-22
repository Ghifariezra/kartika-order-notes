import type { ZodType } from "zod";
import { type ErrorDetail, ValidationError } from "@/errors/http-error.js";

/** Parse untrusted HTTP input once and translate Zod issues into the API error contract. */
export function parseRequest<T>(schema: ZodType<T>, input: unknown): T {
    const result = schema.safeParse(input);
    if (!result.success) {
        const details: ErrorDetail[] = result.error.issues.map((issue) => ({
            field: issue.path.map(String).join("."),
            message: issue.message,
        }));
        throw new ValidationError(details);
    }
    return result.data;
}
