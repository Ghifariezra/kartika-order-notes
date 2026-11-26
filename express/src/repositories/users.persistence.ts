import { ConflictError } from "@/errors/http-error.js";
import type { QueryExecutor } from "@/infrastructure/database.js";
import type { UserRow } from "@/schemas/services/users/users.schema.js";

export type UserIdentity = Pick<UserRow, "id" | "full_name" | "email">;

export interface UserCredentials extends UserIdentity {
    password_hash: string;
    is_active: boolean;
}

export interface CreateUserRecord {
    full_name: string;
    email: string;
    password_hash: string;
}

export interface UpdateUserRecord {
    full_name?: string;
    email?: string;
    password_hash?: string;
    is_active?: boolean;
}

export const USER_SELECT = `
    id,
    full_name,
    email,
    is_active,
    created_at,
    updated_at
`;

/** Insert a user through the caller's executor so signup can share a transaction with session creation. */
export async function insertUserRecord(
    executor: QueryExecutor,
    input: CreateUserRecord,
): Promise<UserRow> {
    const result = await executor.query<UserRow>(
        `INSERT INTO users (full_name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING ${USER_SELECT}`,
        [input.full_name, input.email, input.password_hash],
    );

    const created = result.rows[0];
    if (!created) throw new Error("Database tidak mengembalikan user yang baru dibuat");
    return created;
}

/** Translate only the users-email unique constraint; unrelated database errors remain untouched. */
export function mapUniqueUserEmailError(error: unknown): never {
    if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505" &&
        "constraint" in error &&
        error.constraint === "uq_users_email"
    ) {
        throw new ConflictError("USER_EMAIL_EXISTS", "Email sudah digunakan oleh pengguna lain");
    }
    throw error;
}
