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

export const closePool = () => pool.end();
