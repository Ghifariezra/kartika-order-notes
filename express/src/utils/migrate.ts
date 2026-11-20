import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "../../db/migrations");

interface MigrationFile {
    name: string; // nama file saja, dipakai sebagai kunci di schema_migrations
    fullPath: string;
}

// db/migrations dikelompokkan per subfolder (init/, cleanup/, create/, views/).
// Urutan eksekusi ditentukan awalan nomor pada NAMA FILE, bukan nama folder.
async function listMigrationFiles(): Promise<MigrationFile[]> {
    const entries = await fs.readdir(MIGRATIONS_DIR, { recursive: true });
    const files = entries
        .filter((entry) => entry.endsWith(".sql"))
        .map((entry) => ({
            name: path.basename(entry),
            fullPath: path.join(MIGRATIONS_DIR, entry),
        }))
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

    if (files.length === 0) throw new Error(`Tidak ada file .sql di ${MIGRATIONS_DIR}`);

    const seen = new Set<string>();
    for (const { name } of files) {
        if (seen.has(name)) throw new Error(`Nama file migrasi duplikat antar-folder: ${name}`);
        seen.add(name);
    }
    return files;
}

export async function runMigrations(connectionString: string): Promise<string[]> {
    const files = await listMigrationFiles();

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

        for (const { name, fullPath } of files) {
            if (done.has(name)) continue;

            const sql = await fs.readFile(fullPath, "utf8");
            if (!sql.replace(/--.*$/gm, "").trim()) throw new Error(`Migrasi ${name} kosong`);

            try {
                await client.query("BEGIN");
                await client.query(sql);
                await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
                await client.query("COMMIT");
                applied.push(name);
            } catch (err) {
                await client.query("ROLLBACK");
                throw new Error(`Migrasi ${name} gagal: ${(err as Error).message}`);
            }
        }
    } finally {
        await client.end();
    }
    return applied;
}
