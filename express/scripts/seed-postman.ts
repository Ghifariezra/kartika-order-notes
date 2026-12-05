import pg from "pg";
import { env } from "@/configs/env.config.js";

const remove = process.argv.includes("--remove");

function readOwnerEmail(): string | undefined {
    const index = process.argv.indexOf("--owner");
    if (index === -1) return undefined;
    const value = process.argv[index + 1]?.trim().toLowerCase();
    if (!value || value.startsWith("--")) {
        throw new Error("Pemakaian: --owner <email>");
    }
    return value;
}

const ownerEmail = readOwnerEmail();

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
        let ownerId: string | null = null;

        if (ownerEmail) {
            const owner = await client.query<{ id: string }>(
                "SELECT id FROM users WHERE email = $1 AND is_active = TRUE",
                [ownerEmail],
            );
            if (owner.rows.length === 0) {
                throw new Error(
                    `User aktif dengan email ${ownerEmail} tidak ditemukan. Buat akunnya dulu (jalankan folder Express di Postman sekali, request 'Setup - Owner Sign Up').`,
                );
            }
            ownerId = owner.rows[0].id;
        } else {
            console.warn(
                "Peringatan: tanpa --owner, seed dibuat tanpa pemilik (user_id NULL) dan tidak bisa diakses lewat API.",
            );
        }

        const existing = await client.query<{ id: string; user_id: string | null }>(
            "SELECT id, user_id FROM catering_orders WHERE event_label = $1 ORDER BY id LIMIT 1",
            ["Postman seed"],
        );

        if (existing.rows.length > 0) {
            const seed = existing.rows[0];
            console.log(`Seed sudah ada, order id = ${seed.id}`);

            if (ownerId === null) {
                // Tanpa --owner: tidak mengubah apa pun.
            } else if (seed.user_id === null) {
                await client.query("UPDATE catering_orders SET user_id = $1 WHERE id = $2", [
                    ownerId,
                    seed.id,
                ]);
                console.log(`Seed di-claim oleh ${ownerEmail} (user id = ${ownerId})`);
            } else if (seed.user_id === ownerId) {
                console.log(`Seed sudah dimiliki ${ownerEmail}`);
            } else {
                console.warn(
                    `Peringatan: seed dimiliki user id = ${seed.user_id}, bukan ${ownerEmail}. Jalankan --remove lalu seed ulang bila ingin memindahkan.`,
                );
            }
        } else {
            const inserted = await client.query(
                `INSERT INTO catering_orders (user_id, event_label, source_channel, delivery_address, total_amount, notes)
                 VALUES ($1, $2, $3, $4, NULL, $5)
                 RETURNING id`,
                [
                    ownerId,
                    "Postman seed",
                    "langsung",
                    "Jl. Dummy No. 1, Jakarta",
                    "Data seed untuk Postman",
                ],
            );
            console.log(
                `Seed dibuat, order id = ${inserted.rows[0].id}${ownerEmail ? `, pemilik = ${ownerEmail}` : ""}`,
            );
        }
    }

    const total = await client.query("SELECT count(*)::int AS total FROM catering_orders");
    console.log("Total order di database ini:", total.rows[0].total);
} finally {
    await client.end();
}
