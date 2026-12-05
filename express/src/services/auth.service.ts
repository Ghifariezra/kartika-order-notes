import { createHash, randomUUID } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import {
    AUTH_JWT_AUDIENCE,
    AUTH_JWT_ISSUER,
    AUTH_SESSION_TTL_MS,
    getAuthConfig,
} from "@/configs/auth.config.js";
import { UnauthorizedError, ValidationError } from "@/errors/http-error.js";
import type {
    AuthenticatedPrincipal,
    AuthRepository,
    AuthUser,
    IssuedAuthSession,
} from "@/repositories/auth.repository.js";
import type { SignInInput, SignUpInput } from "@/schemas/services/auth/auth.schema.js";
import { buildCreateUserRecord } from "@/services/user-record.factory.js";
import type { EmailDomainChecker, EmailDomainStatus } from "@/utils/email-domain.js";
import { hashPassword, passwordHashNeedsUpgrade, verifyPassword } from "@/utils/password.js";

const DUMMY_PASSWORD_HASH = [
    "scrypt",
    1 << 15,
    8,
    1,
    Buffer.alloc(16).toString("base64url"),
    Buffer.alloc(64).toString("base64url"),
].join("$");

export interface AuthResult {
    user: AuthUser;
    access_token: string;
    token_type: "Bearer";
    expires_at: Date;
}

export type { AuthenticatedPrincipal };

export interface AuthUseCase {
    signUp(input: SignUpInput): Promise<AuthResult>;
    signIn(input: SignInInput): Promise<AuthResult>;
    authenticate(accessToken: string): Promise<AuthenticatedPrincipal>;
    logout(sessionId: string): Promise<void>;
}

function hashAccessToken(accessToken: string): string {
    return createHash("sha256").update(accessToken).digest("hex");
}

function invalidCredentials(): UnauthorizedError {
    return new UnauthorizedError("INVALID_CREDENTIALS", "Email atau password salah");
}

function invalidSession(): UnauthorizedError {
    return new UnauthorizedError("INVALID_SESSION", "Sesi tidak valid atau sudah berakhir");
}

async function issueAccessToken(userId: string): Promise<IssuedAuthSession> {
    const config = getAuthConfig();
    const issuedAt = Math.floor(Date.now() / 1000);
    const expiresAt = new Date((issuedAt + AUTH_SESSION_TTL_MS / 1000) * 1000);
    const accessToken = await new SignJWT({ token_use: "access" })
        .setProtectedHeader({ alg: "HS256", typ: "JWT" })
        .setIssuer(AUTH_JWT_ISSUER)
        .setAudience(AUTH_JWT_AUDIENCE)
        .setSubject(userId)
        .setJti(randomUUID())
        .setIssuedAt(issuedAt)
        .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
        .sign(new TextEncoder().encode(config.jwtSecret));

    return {
        access_token: accessToken,
        token_hash: hashAccessToken(accessToken),
        expires_at: expiresAt,
    };
}

const EMAIL_DOMAIN_MESSAGES: Record<Exclude<EmailDomainStatus, "ok">, string> = {
    disposable: "Email sementara (disposable) tidak diperbolehkan",
    no_mail_server: "Domain email tidak dapat menerima email",
};

/** Authentication use cases. JWTs are returned only to the HTTP adapter for cookie delivery. */
export class AuthService implements AuthUseCase {
    constructor(
        private readonly repository: AuthRepository,
        // Default permisif agar test lama (test@example.test) tetap jalan; container memasang checker asli.
        private readonly checkEmailDomain: EmailDomainChecker = async () => "ok",
    ) {}

    async signUp(input: SignUpInput): Promise<AuthResult> {
        const domainStatus = await this.checkEmailDomain(input.email);
        if (domainStatus !== "ok") {
            throw new ValidationError([
                { field: "email", message: EMAIL_DOMAIN_MESSAGES[domainStatus] },
            ]);
        }

        const userRecord = await buildCreateUserRecord(input);
        const created = await this.repository.createAccountWithSession(userRecord, (user) =>
            issueAccessToken(user.id),
        );

        return {
            user: {
                id: created.user.id,
                full_name: created.user.full_name,
                email: created.user.email,
            },
            access_token: created.access_token,
            token_type: "Bearer",
            expires_at: created.expires_at,
        };
    }

    async signIn(input: SignInInput): Promise<AuthResult> {
        const credentials = await this.repository.findCredentialsByEmail(input.email);
        const passwordMatches = await verifyPassword(
            input.password,
            credentials?.password_hash ?? DUMMY_PASSWORD_HASH,
        );

        if (!credentials?.is_active || !passwordMatches) {
            throw invalidCredentials();
        }

        if (passwordHashNeedsUpgrade(credentials.password_hash)) {
            const upgradedHash = await hashPassword(input.password);
            const upgraded = await this.repository.updatePasswordHash(
                credentials.id,
                credentials.password_hash,
                upgradedHash,
            );
            // A concurrent password change/deactivation wins; do not issue a session using old credentials.
            if (!upgraded) throw invalidCredentials();
        }

        const issuedSession = await issueAccessToken(credentials.id);
        const sessionId = await this.repository.createSession(
            credentials.id,
            issuedSession.token_hash,
            issuedSession.expires_at,
        );

        // The user may have been deactivated after the credentials were verified.
        if (!sessionId) throw invalidCredentials();

        return {
            user: {
                id: credentials.id,
                full_name: credentials.full_name,
                email: credentials.email,
            },
            access_token: issuedSession.access_token,
            token_type: "Bearer",
            expires_at: issuedSession.expires_at,
        };
    }

    async authenticate(accessToken: string): Promise<AuthenticatedPrincipal> {
        let subject: string;
        try {
            const config = getAuthConfig();
            const { payload } = await jwtVerify(
                accessToken,
                new TextEncoder().encode(config.jwtSecret),
                {
                    algorithms: ["HS256"],
                    issuer: AUTH_JWT_ISSUER,
                    audience: AUTH_JWT_AUDIENCE,
                    requiredClaims: ["sub", "exp", "iat", "jti", "token_use"],
                },
            );

            if (payload.token_use !== "access" || typeof payload.sub !== "string") {
                throw invalidSession();
            }
            subject = payload.sub;
        } catch {
            throw invalidSession();
        }

        const session = await this.repository.findActiveSession(hashAccessToken(accessToken));
        if (!session || session.user.id !== subject) throw invalidSession();
        return session;
    }

    async logout(sessionId: string): Promise<void> {
        const revoked = await this.repository.revokeSession(sessionId);
        if (!revoked) throw invalidSession();
    }
}
