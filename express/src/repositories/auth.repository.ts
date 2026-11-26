import type { Database } from "@/infrastructure/database.js";
import { updatePasswordHashAndRevokeSessions } from "@/repositories/auth-sessions.persistence.js";
import {
    type CreateUserRecord,
    insertUserRecord,
    mapUniqueUserEmailError,
    type UserCredentials,
    type UserIdentity,
} from "@/repositories/users.persistence.js";

export type AuthUser = UserIdentity;
export type AuthCredentials = UserCredentials;
export type CreateAuthAccountInput = CreateUserRecord;

export interface AuthenticatedPrincipal {
    session_id: string;
    user: AuthUser;
    expires_at: Date;
}

export interface IssuedAuthSession {
    access_token: string;
    token_hash: string;
    expires_at: Date;
}

export interface CreateAuthAccountResult
    extends Pick<IssuedAuthSession, "access_token" | "expires_at"> {
    user: AuthUser;
    session_id: string;
}

export interface AuthRepository {
    createAccountWithSession(
        input: CreateAuthAccountInput,
        issueSession: (user: AuthUser) => Promise<IssuedAuthSession>,
    ): Promise<CreateAuthAccountResult>;
    findCredentialsByEmail(email: string): Promise<AuthCredentials | null>;
    createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<string | null>;
    findActiveSession(tokenHash: string): Promise<AuthenticatedPrincipal | null>;
    revokeSession(sessionId: string): Promise<boolean>;
    updatePasswordHash(userId: string, expectedHash: string, nextHash: string): Promise<boolean>;
}

/** PostgreSQL persistence for user credentials and revocable JWT-backed sessions. */
export class PgAuthRepository implements AuthRepository {
    constructor(private readonly database: Database) {}

    async createAccountWithSession(
        input: CreateAuthAccountInput,
        issueSession: (user: AuthUser) => Promise<IssuedAuthSession>,
    ): Promise<CreateAuthAccountResult> {
        try {
            return await this.database.transaction(async (connection) => {
                const user = await insertUserRecord(connection, input);

                // The JWT subject needs the generated user ID; create the token inside this transaction
                // so a signing or insert failure rolls back account creation as well.
                const issuedSession = await issueSession(user);
                const sessionResult = await connection.query<{ id: string }>(
                    `INSERT INTO auth_sessions (user_id, token_hash, expires_at)
                     VALUES ($1, $2, $3)
                     RETURNING id`,
                    [user.id, issuedSession.token_hash, issuedSession.expires_at],
                );
                const sessionId = sessionResult.rows[0]?.id;
                if (!sessionId) {
                    throw new Error("Database tidak mengembalikan session yang baru dibuat");
                }

                return {
                    user,
                    session_id: sessionId,
                    access_token: issuedSession.access_token,
                    expires_at: issuedSession.expires_at,
                };
            });
        } catch (error) {
            return mapUniqueUserEmailError(error);
        }
    }

    async findCredentialsByEmail(email: string): Promise<AuthCredentials | null> {
        const result = await this.database.query<AuthCredentials>(
            `SELECT id, full_name, email, password_hash, is_active
             FROM users
             WHERE email = $1
             LIMIT 1`,
            [email],
        );
        return result.rows[0] ?? null;
    }

    async createSession(
        userId: string,
        tokenHash: string,
        expiresAt: Date,
    ): Promise<string | null> {
        return this.database.transaction(async (connection) => {
            // Serialize session creation with account deactivation/password changes.
            const activeUser = await connection.query<{ id: string }>(
                "SELECT id FROM users WHERE id = $1 AND is_active = TRUE FOR UPDATE",
                [userId],
            );
            if (!activeUser.rows[0]) return null;

            const result = await connection.query<{ id: string }>(
                `INSERT INTO auth_sessions (user_id, token_hash, expires_at)
                 VALUES ($1, $2, $3)
                 RETURNING id`,
                [userId, tokenHash, expiresAt],
            );
            return result.rows[0]?.id ?? null;
        });
    }

    async findActiveSession(tokenHash: string): Promise<AuthenticatedPrincipal | null> {
        const result = await this.database.query<{
            session_id: string;
            expires_at: Date;
            user_id: string;
            full_name: string;
            email: string;
        }>(
            `SELECT
                s.id AS session_id,
                s.expires_at,
                u.id AS user_id,
                u.full_name,
                u.email
             FROM auth_sessions s
             INNER JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = $1
               AND s.revoked_at IS NULL
               AND s.expires_at > CURRENT_TIMESTAMP
               AND u.is_active = TRUE
             LIMIT 1`,
            [tokenHash],
        );

        const row = result.rows[0];
        if (!row) return null;

        return {
            session_id: row.session_id,
            expires_at: row.expires_at,
            user: {
                id: row.user_id,
                full_name: row.full_name,
                email: row.email,
            },
        };
    }

    async revokeSession(sessionId: string): Promise<boolean> {
        const result = await this.database.query<{ id: string }>(
            `UPDATE auth_sessions
             SET revoked_at = CURRENT_TIMESTAMP
             WHERE id = $1 AND revoked_at IS NULL
             RETURNING id`,
            [sessionId],
        );
        return result.rows.length > 0;
    }

    async updatePasswordHash(
        userId: string,
        expectedHash: string,
        nextHash: string,
    ): Promise<boolean> {
        return this.database.transaction((connection) =>
            updatePasswordHashAndRevokeSessions(connection, userId, expectedHash, nextHash),
        );
    }
}
