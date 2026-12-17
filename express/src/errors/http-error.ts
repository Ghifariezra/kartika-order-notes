export interface ErrorDetail {
    field?: string;
    message: string;
}

export class HttpError extends Error {
    constructor(
        public readonly statusCode: number,
        public readonly code: string,
        message: string,
        public readonly details: ErrorDetail[] = [],
    ) {
        super(message);
        this.name = new.target.name;
        Object.setPrototypeOf(this, new.target.prototype);
    }
}

export class ValidationError extends HttpError {
    constructor(details: ErrorDetail[]) {
        super(400, "VALIDATION_ERROR", "Data request tidak valid", details);
    }
}

export class NotFoundError extends HttpError {
    constructor(code: string, message: string) {
        super(404, code, message);
    }
}

export class ConflictError extends HttpError {
    constructor(code: string, message: string) {
        super(409, code, message);
    }
}

export class ForbiddenError extends HttpError {
    constructor(code: string, message: string) {
        super(403, code, message);
    }
}

export class UnauthorizedError extends HttpError {
    constructor(code: string, message: string) {
        super(401, code, message);
    }
}

export class TooManyRequestsError extends HttpError {
    constructor(code: string, message: string) {
        super(429, code, message);
    }
}

export class ServiceUnavailableError extends HttpError {
    constructor(code: string, message: string) {
        super(503, code, message);
    }
}
