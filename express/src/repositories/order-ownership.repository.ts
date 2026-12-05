import type { Database } from "@/infrastructure/database.js";

export interface OrderOwnershipRepository {
    /** True only when the order exists AND belongs to the user. Legacy orders (user_id NULL) are never owned. */
    isOwnedBy(orderId: string, userId: string): Promise<boolean>;
}

/** PostgreSQL ownership lookup used by route guards. Kept separate from the CRUD repositories. */
export class PgOrderOwnershipRepository implements OrderOwnershipRepository {
    constructor(private readonly database: Database) {}

    async isOwnedBy(orderId: string, userId: string): Promise<boolean> {
        const result = await this.database.query<{ id: string }>(
            "SELECT id FROM catering_orders WHERE id = $1 AND user_id = $2 LIMIT 1",
            [orderId, userId],
        );
        return result.rows.length > 0;
    }
}
