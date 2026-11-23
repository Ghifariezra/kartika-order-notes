import { ConflictError } from "@/errors/http-error.js";
import type { Database } from "@/infrastructure/database.js";
import type { ListUsersQuery, UserRow } from "@/schemas/services/users/users.schema.js";

export type UserRecord = UserRow;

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

export interface UserPagination {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
}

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

const USER_SELECT = `
    id,
    full_name,
    email,
    is_active,
    created_at,
    updated_at
`;

function mapUniqueEmailError(error: unknown): never {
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

function buildUserFilters(query: ListUsersQuery): { where: string; params: unknown[] } {
    const conditions: string[] = [];
    const params: unknown[] = [];
    const bind = (value: unknown): string => {
        params.push(value);
        return `$${params.length}`;
    };

    if (query.q) {
        const search = bind(`%${query.q}%`);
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
            pagination: {
                page: query.page,
                limit: query.limit,
                total,
                total_pages: Math.ceil(total / query.limit),
            },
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
            const result = await this.database.query<UserRecord>(
                `INSERT INTO users (full_name, email, password_hash)
                 VALUES ($1, $2, $3)
                 RETURNING ${USER_SELECT}`,
                [input.full_name, input.email, input.password_hash],
            );

            const created = result.rows[0];
            if (!created) throw new Error("Database tidak mengembalikan user yang baru dibuat");
            return created;
        } catch (error) {
            return mapUniqueEmailError(error);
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
            const result = await this.database.query<UserRecord>(
                `UPDATE users
                 SET ${assignments.join(", ")}, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1
                 RETURNING ${USER_SELECT}`,
                values,
            );
            return result.rows[0] ?? null;
        } catch (error) {
            return mapUniqueEmailError(error);
        }
    }

    /** Soft deletion preserves historical order ownership and prevents orphaning order records. */
    async deactivate(userId: string): Promise<UserRecord | null> {
        const result = await this.database.query<UserRecord>(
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
        return result.rows[0] ?? null;
    }
}
