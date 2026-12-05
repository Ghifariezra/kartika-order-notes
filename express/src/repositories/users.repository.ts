import type { Database } from "@/infrastructure/database.js";
import { revokeActiveUserSessions } from "@/repositories/auth-sessions.persistence.js";
import {
    type CreateUserRecord,
    insertUserRecord,
    mapUniqueUserEmailError,
    type UpdateUserRecord,
    USER_SELECT,
} from "@/repositories/users.persistence.js";
import type { ListUsersQuery, UserRow } from "@/schemas/services/users/users.schema.js";
import { escapeLike } from "@/utils/escape-like.js";
import { createPaginationMeta, type PaginationMeta } from "@/utils/pagination.js";

export type { CreateUserRecord, UpdateUserRecord } from "@/repositories/users.persistence.js";

export type UserRecord = UserRow;

export type UserPagination = PaginationMeta;

export interface UserListResult {
    items: UserRecord[];
    pagination: UserPagination;
}

export interface UsersRepository {
    findAll(query: ListUsersQuery): Promise<UserListResult>;
    findById(userId: string): Promise<UserRecord | null>;
    create(input: CreateUserRecord): Promise<UserRecord>;
    update(userId: string, input: UpdateUserRecord): Promise<UserRecord | null>;
    deactivate(userId: string): Promise<UserRecord | null>;
}

function buildUserFilters(query: ListUsersQuery): { where: string; params: unknown[] } {
    const conditions: string[] = [];
    const params: unknown[] = [];
    const bind = (value: unknown): string => {
        params.push(value);
        return `$${params.length}`;
    };

    if (query.q) {
        const search = bind(`%${escapeLike(query.q)}%`);
        conditions.push(`(u.full_name ILIKE ${search} OR u.email ILIKE ${search})`);
    }

    if (query.is_active !== undefined) {
        conditions.push(`u.is_active = ${bind(query.is_active)}`);
    }

    return {
        where: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
        params,
    };
}

/** PostgreSQL repository. Password hashes are write-only and are never selected for API responses. */
export class PgUsersRepository implements UsersRepository {
    constructor(private readonly database: Database) {}

    async findAll(query: ListUsersQuery): Promise<UserListResult> {
        const filters = buildUserFilters(query);
        const limitPlaceholder = filters.params.length + 1;
        const offsetPlaceholder = filters.params.length + 2;
        const pageParams = [...filters.params, query.limit, (query.page - 1) * query.limit];

        const [countResult, usersResult] = await Promise.all([
            this.database.query<{ total: string }>(
                `SELECT COUNT(*)::text AS total
                 FROM users u
                 ${filters.where}`,
                filters.params,
            ),
            this.database.query<UserRecord>(
                `SELECT ${USER_SELECT}
                 FROM users u
                 ${filters.where}
                 ORDER BY u.created_at DESC, u.id DESC
                 LIMIT $${limitPlaceholder} OFFSET $${offsetPlaceholder}`,
                pageParams,
            ),
        ]);

        const total = Number(countResult.rows[0]?.total ?? 0);
        return {
            items: usersResult.rows,
            pagination: createPaginationMeta(query.page, query.limit, total),
        };
    }

    async findById(userId: string): Promise<UserRecord | null> {
        const result = await this.database.query<UserRecord>(
            `SELECT ${USER_SELECT}
             FROM users
             WHERE id = $1
             LIMIT 1`,
            [userId],
        );
        return result.rows[0] ?? null;
    }

    async create(input: CreateUserRecord): Promise<UserRecord> {
        try {
            return await insertUserRecord(this.database, input);
        } catch (error) {
            return mapUniqueUserEmailError(error);
        }
    }

    async update(userId: string, input: UpdateUserRecord): Promise<UserRecord | null> {
        const fields: Array<{ key: keyof UpdateUserRecord; column: string }> = [
            { key: "full_name", column: "full_name" },
            { key: "email", column: "email" },
            { key: "password_hash", column: "password_hash" },
            { key: "is_active", column: "is_active" },
        ];

        const values: unknown[] = [userId];
        const assignments: string[] = [];
        for (const field of fields) {
            const value = input[field.key];
            if (value === undefined) continue;
            values.push(value);
            assignments.push(`${field.column} = $${values.length}`);
        }

        if (assignments.length === 0) return this.findById(userId);

        try {
            return await this.database.transaction(async (connection) => {
                const result = await connection.query<UserRecord>(
                    `UPDATE users
                     SET ${assignments.join(", ")}, updated_at = CURRENT_TIMESTAMP
                     WHERE id = $1
                     RETURNING ${USER_SELECT}`,
                    values,
                );
                const updated = result.rows[0] ?? null;

                // Changing a password or deactivating an account invalidates all existing sessions.
                if (updated && (input.password_hash !== undefined || input.is_active === false)) {
                    await revokeActiveUserSessions(connection, userId);
                }

                return updated;
            });
        } catch (error) {
            return mapUniqueUserEmailError(error);
        }
    }

    /** Soft deletion preserves order history and revokes every active authentication session. */
    async deactivate(userId: string): Promise<UserRecord | null> {
        return this.database.transaction(async (connection) => {
            const result = await connection.query<UserRecord>(
                `UPDATE users
                 SET is_active = FALSE,
                     updated_at = CASE
                         WHEN is_active THEN CURRENT_TIMESTAMP
                         ELSE updated_at
                     END
                 WHERE id = $1
                 RETURNING ${USER_SELECT}`,
                [userId],
            );
            const deactivated = result.rows[0] ?? null;
            if (!deactivated) return null;

            await revokeActiveUserSessions(connection, userId);
            return deactivated;
        });
    }
}
