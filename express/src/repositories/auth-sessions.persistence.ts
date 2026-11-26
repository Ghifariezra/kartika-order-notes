import type { QueryExecutor } from "@/infrastructure/database.js";

export async function revokeActiveUserSessions(
    executor: QueryExecutor,
    userId: string,
): Promise<void> {
    await executor.query(
        `UPDATE auth_sessions
         SET revoked_at = CURRENT_TIMESTAMP
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId],
    );
}

/** Compare-and-swap the credential hash and revoke sessions in the same transaction. */
export async function updatePasswordHashAndRevokeSessions(
    executor: QueryExecutor,
    userId: string,
    expectedHash: string,
    nextHash: string,
): Promise<boolean> {
    const result = await executor.query<{ id: string }>(
        `UPDATE users
         SET password_hash = $3
         WHERE id = $1 AND password_hash = $2 AND is_active = TRUE
         RETURNING id`,
        [userId, expectedHash, nextHash],
    );
    if (!result.rows[0]) return false;

    await revokeActiveUserSessions(executor, userId);
    return true;
}
