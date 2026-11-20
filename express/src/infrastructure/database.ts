import type { Pool, QueryResult, QueryResultRow } from "pg";

/** Minimal database contract consumed by repositories. */
export interface QueryExecutor {
    query<T extends QueryResultRow = QueryResultRow>(
        sql: string,
        params?: unknown[],
    ): Promise<QueryResult<T>>;
}

/** Adds transaction support without coupling application code to pg.Pool. */
export interface Database extends QueryExecutor {
    transaction<T>(work: (connection: QueryExecutor) => Promise<T>): Promise<T>;
}

/** PostgreSQL adapter. Inject this into repositories instead of importing the pool there. */
export class PostgresDatabase implements Database {
    constructor(private readonly pool: Pool) {}

    query<T extends QueryResultRow = QueryResultRow>(
        sql: string,
        params?: unknown[],
    ): Promise<QueryResult<T>> {
        return this.pool.query<T>(sql, params);
    }

    async transaction<T>(work: (connection: QueryExecutor) => Promise<T>): Promise<T> {
        const client = await this.pool.connect();

        try {
            await client.query("BEGIN");
            const result = await work(client);
            await client.query("COMMIT");
            return result;
        } catch (error) {
            await client.query("ROLLBACK").catch(() => undefined);
            throw error;
        } finally {
            client.release();
        }
    }
}
