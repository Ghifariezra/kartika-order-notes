import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "../../db/migrations");

export async function runMigrations(connectionString: string): Promise<string[]> {
    const client = new pg.Client({ connectionString });
    await client.connect();
    const applied: string[] = [];
    try {
        await client.query("SELECT pg_advisory_lock(727272)"); // cegah dua proses migrasi sekaligus
        await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
            name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);

        const done = new Set(
            (await client.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map(
                (r) => r.name,
            ),
        );
        const files = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();

        for (const file of files) {
            if (done.has(file)) continue;

            const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
            if (!sql.replace(/--.*$/gm, "").trim()) throw new Error(`Migrasi ${file} kosong`);

            try {
                await client.query("BEGIN");
                await client.query(sql);
                await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
                await client.query("COMMIT");
                applied.push(file);
            } catch (err) {
                await client.query("ROLLBACK");
                throw new Error(`Migrasi ${file} gagal: ${(err as Error).message}`);
            }
        }
    } finally {
        await client.end();
    }
    return applied;
}
