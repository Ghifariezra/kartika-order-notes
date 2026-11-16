import pg from "pg";
import { env } from "@/configs/env.config.js";

export const pool = new pg.Pool({
    connectionString: env.DATABASE_URL,
    max: env.NODE_ENV === "test" ? 3 : 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000, // Neon free bisa tertidur, koneksi pertama lambat
});

// Neon menutup koneksi idle; tanpa handler ini proses bisa crash
pool.on("error", (err) => console.error("[db] idle client error:", err.message));

export const query = <T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[],
) => pool.query<T>(text, params);

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}

export const closePool = () => pool.end();
