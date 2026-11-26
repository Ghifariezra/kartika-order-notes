import pg from "pg";
import { env } from "@/configs/env.config.js";

const remove = process.argv.includes("--remove");

if (env.NODE_ENV === "production") {
    throw new Error("Seed Postman tidak boleh dijalankan pada production.");
}
if (env.NODE_ENV === "test" && !remove) {
    throw new Error("Seed Postman tidak boleh dijalankan pada mode test.");
}

const url = new URL(env.DIRECT_URL);
const client = new pg.Client({ connectionString: env.DIRECT_URL });
await client.connect();

try {
    const target = await client.query(
        "SELECT current_database() AS db, current_schema() AS schema",
    );
    console.log("Target:", { mode: env.NODE_ENV, host: url.hostname, ...target.rows[0] });

    if (remove) {
        const removed = await client.query(
            "DELETE FROM catering_orders WHERE event_label = $1 RETURNING id",
            ["Postman seed"],
        );
        console.log(
            "Seed dihapus, id:",
            removed.rows.map((row) => row.id),
        );
    } else {
        const existing = await client.query(
            "SELECT id FROM catering_orders WHERE event_label = $1 ORDER BY id LIMIT 1",
            ["Postman seed"],
        );

        if (existing.rows.length > 0) {
            console.log(`Seed sudah ada, order id = ${existing.rows[0].id}`);
        } else {
            const inserted = await client.query(
                `INSERT INTO catering_orders (event_label, source_channel, delivery_address, total_amount, notes)
                 VALUES ($1, $2, $3, NULL, $4)
                 RETURNING id`,
                ["Postman seed", "langsung", "Jl. Dummy No. 1, Jakarta", "Data seed untuk Postman"],
            );
            console.log(`Seed dibuat, order id = ${inserted.rows[0].id}`);
        }
    }

    const total = await client.query("SELECT count(*)::int AS total FROM catering_orders");
    console.log("Total order di database ini:", total.rows[0].total);
} finally {
    await client.end();
}
