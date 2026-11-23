import { randomUUID } from "node:crypto";
import { query } from "@/configs/neon.config.js";
import { TEST_PREFIX } from "../setup/global-fixtures.js";

// Label unik per file/tes; berawalan TEST_PREFIX agar dibersihkan teardown jika after() terlewat
export const testLabel = () => `${TEST_PREFIX}${randomUUID()}`;

// Kembalikan kode error Postgres (mis. 23514 check, 23503 FK, 23502 not null), atau null jika sukses
export const pgErrorCode = (p: Promise<unknown>) =>
    p.then(
        () => null,
        (e: { code?: string }) => e.code ?? "unknown",
    );

// BIGINT dari pg berupa string
export async function insertOrder(label: string, address = "Jl. Dummy No. 1"): Promise<string> {
    const { rows } = await query<{ id: string }>(
        "INSERT INTO catering_orders (event_label, delivery_address) VALUES ($1, $2) RETURNING id",
        [label, address],
    );
    return rows[0]?.id as string;
}

export async function insertService(orderId: string, portionCount = 50): Promise<string> {
    const { rows } = await query<{ id: string }>(
        `INSERT INTO order_services (order_id, service_date, meal_period, portion_count)
         VALUES ($1, '2026-12-01', 'siang', $2) RETURNING id`,
        [orderId, portionCount],
    );
    return rows[0]?.id as string;
}

// Menghapus order sekaligus semua turunannya (ON DELETE CASCADE)
export const cleanupOrders = (label: string) =>
    query("DELETE FROM catering_orders WHERE event_label = $1", [label]);

export const cleanupOrdersByPrefix = (prefix: string) =>
    query("DELETE FROM catering_orders WHERE starts_with(event_label, $1)", [prefix]);

// ID yang pasti tidak ada, untuk uji FK
export const MISSING_ID = "999999999999";

// Delete test users only after test orders have been cleaned up (FK uses ON DELETE RESTRICT).
export const cleanupUsersByPrefix = (prefix: string) =>
    query("DELETE FROM users WHERE starts_with(email, $1)", [prefix]);
