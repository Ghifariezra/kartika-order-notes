import { Router } from "express";
import { createApp } from "@/app.factory.js";
import { AuthController } from "@/controllers/auth.controller.js";
import { UnauthorizedError } from "@/errors/http-error.js";
import { createAuthRouter } from "@/routes/auth.route.js";
import type { SignInInput, SignUpInput } from "@/schemas/services/auth/auth.schema.js";
import type { AuthenticatedPrincipal, AuthResult, AuthUseCase } from "@/services/auth.service.js";

export interface RecordedAuthCall {
    method: string;
    args: unknown[];
}

const sampleUser = {
    id: "1",
    full_name: "Test User",
    email: "test@example.test",
};

const sampleResult: AuthResult = {
    user: sampleUser,
    access_token: "valid-test-token",
    token_type: "Bearer",
    expires_at: new Date("2026-12-03T00:00:00.000Z"),
};

const samplePrincipal: AuthenticatedPrincipal = {
    session_id: "10",
    user: sampleUser,
    expires_at: new Date("2026-12-03T00:00:00.000Z"),
};

/** Exercises the actual auth controller/router/middleware pipeline with a replaceable use-case boundary. */
export function createAuthHttpTestApp(overrides: Partial<AuthUseCase> = {}) {
    const calls: RecordedAuthCall[] = [];
    const service: AuthUseCase = {
        signUp: async (input: SignUpInput) => {
            calls.push({ method: "signUp", args: [input] });
            return sampleResult;
        },
        signIn: async (input: SignInInput) => {
            calls.push({ method: "signIn", args: [input] });
            return sampleResult;
        },
        authenticate: async (accessToken: string) => {
            calls.push({ method: "authenticate", args: [accessToken] });
            if (accessToken !== sampleResult.access_token) {
                throw new UnauthorizedError(
                    "INVALID_SESSION",
                    "Sesi tidak valid atau sudah berakhir",
                );
            }
            return samplePrincipal;
        },
        logout: async (sessionId: string) => {
            calls.push({ method: "logout", args: [sessionId] });
        },
        ...overrides,
    };

    const app = createApp({
        authRouter: createAuthRouter(new AuthController(service), service),
        usersRouter: Router(),
        cateringOrdersRouter: Router(),
        orderServicesRouter: Router(),
        checkDatabase: async () => undefined,
    });

    return { app, calls };
}
