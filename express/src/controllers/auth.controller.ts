import type { Request, Response } from "express";
import { UnauthorizedError } from "@/errors/http-error.js";
import { signInSchema, signUpSchema } from "@/schemas/services/auth/auth.schema.js";
import type { AuthenticatedPrincipal, AuthResult, AuthUseCase } from "@/services/auth.service.js";
import { sendSuccess } from "@/utils/http-response.js";
import { parseRequest } from "@/utils/parse-request.js";

/** HTTP adapter for signup, signin/login, and session logout. */
export class AuthController {
    constructor(private readonly service: AuthUseCase) {}

    private setCookieSession(request: Request, data: AuthResult): void {
        request.session = { access_token: data.access_token } as unknown as NonNullable<
            Request["session"]
        >;
    }

    private publicSessionResult(data: AuthResult) {
        return {
            user: data.user,
            access_token: data.access_token,
            token_type: "Bearer" as const,
            session_type: "cookie" as const,
            expires_at: data.expires_at,
        };
    }

    readonly signUp = async (request: Request, response: Response): Promise<void> => {
        const input = parseRequest(signUpSchema, request.body);
        const data = await this.service.signUp(input);
        this.setCookieSession(request, data);
        sendSuccess(response, 201, this.publicSessionResult(data));
    };

    readonly signIn = async (request: Request, response: Response): Promise<void> => {
        const input = parseRequest(signInSchema, request.body);
        const data = await this.service.signIn(input);
        this.setCookieSession(request, data);
        sendSuccess(response, 200, this.publicSessionResult(data));
    };

    readonly me = async (request: Request, response: Response): Promise<void> => {
        const principal = response.locals.auth as AuthenticatedPrincipal | undefined;

        if (!principal) {
            throw new UnauthorizedError(
                "AUTHENTICATION_REQUIRED",
                "Session atau Bearer token diperlukan",
            );
        }

        const usesBearer = /^Bearer\s+\S+$/i.test(request.get("authorization") ?? "");

        sendSuccess(response, 200, {
            user: principal.user,
            token_type: "Bearer",
            session_type: usesBearer ? "bearer" : "cookie",
            expires_at: principal.expires_at,
        });
    };

    readonly logout = async (request: Request, response: Response): Promise<void> => {
        const principal = response.locals.auth as AuthenticatedPrincipal | undefined;
        if (!principal) {
            throw new UnauthorizedError(
                "AUTHENTICATION_REQUIRED",
                "Session atau Bearer token diperlukan",
            );
        }

        await this.service.logout(principal.session_id);
        request.session = null;
        sendSuccess(response, 200, { logged_out: true });
    };
}
