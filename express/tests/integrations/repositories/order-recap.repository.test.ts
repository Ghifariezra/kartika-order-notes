import { cleanupOrdersByPrefix, cleanupUsersByPrefix, testLabel } from "@tests/helpers/db.js";
import { expect } from "chai";
import { pool } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgCateringOrdersRepository } from "@/repositories/catering-orders.repository.js";
import { PgOrderRecapRepository } from "@/repositories/order-recap.repository.js";
import { PgUsersRepository } from "@/repositories/users.repository.js";
import { createCateringOrderSchema } from "@/schemas/services/orders/catering-orders.schema.js";

const prefix = testLabel();
const database = new PostgresDatabase(pool);
const usersRepository = new PgUsersRepository(database);
const ordersRepository = new PgCateringOrdersRepository(database);
const recapRepository = new PgOrderRecapRepository(database);

describe("PgOrderRecapRepository.getMonthlyAggregates (PostgreSQL integration)", function () {
    this.timeout(60_000);

    let ownerA: string;
    let ownerB: string;

    before(async () => {
        ownerA = (
            await usersRepository.create({
                full_name: "Pemilik Rekap A",
                email: `${prefix}+owner-a@example.test`,
                password_hash: "argon2id$test-hash-not-used-for-login",
            })
        ).id;
        ownerB = (
            await usersRepository.create({
                full_name: "Pemilik Rekap B",
                email: `${prefix}+owner-b@example.test`,
                password_hash: "argon2id$test-hash-not-used-for-login",
            })
        ).id;

        // 1. Pesanan lintas bulan (MIN(service_date) = 2026-11-30) -> masuk seluruhnya ke 2026-11.
        await ordersRepository.create(
            createCateringOrderSchema.parse({
                event_label: `${prefix}:cross-month`,
                delivery_address: "Gedung Lintas Bulan",
                total_amount: 2_500_000,
                services: [
                    {
                        service_date: "2026-11-30",
                        meal_period: "pagi",
                        portion_count: 40,
                        serving_style: "prasmanan",
                        menu_items: [{ item_name: "Nasi Uduk" }],
                    },
                    {
                        service_date: "2026-12-01",
                        meal_period: "malam",
                        portion_count: 25,
                        serving_style: "nasi_kotak",
                        menu_items: [{ item_name: "Ayam Goreng" }],
                    },
                ],
            }),
            ownerA,
        );

        // 2a. Pesanan di 2026-12 dengan serving_style null (tidak_disebutkan) dan lainnya.
        await ordersRepository.create(
            createCateringOrderSchema.parse({
                event_label: `${prefix}:dec-1`,
                delivery_address: "Aula Desember 1",
                total_amount: 1_200_000,
                services: [
                    {
                        service_date: "2026-12-10",
                        meal_period: "siang",
                        portion_count: 30,
                        serving_style: null,
                        menu_items: [{ item_name: "Nasi Liwet" }],
                    },
                    {
                        service_date: "2026-12-11",
                        meal_period: "pagi",
                        portion_count: 20,
                        serving_style: "lainnya",
                        menu_items: [{ item_name: "Snack Box" }],
                    },
                ],
            }),
            ownerA,
        );

        // 2b. Pesanan kedua di 2026-12 dengan total_amount null (dianggap 0).
        await ordersRepository.create(
            createCateringOrderSchema.parse({
                event_label: `${prefix}:dec-2`,
                delivery_address: "Aula Desember 2",
                total_amount: null,
                services: [
                    {
                        service_date: "2026-12-20",
                        meal_period: "siang",
                        portion_count: 15,
                        serving_style: "nasi_kotak",
                        menu_items: [{ item_name: "Nasi Kuning" }],
                    },
                ],
            }),
            ownerA,
        );

        // 3. Pesanan milik ownerB agar verifikasi isolasi pemilik berjalan.
        await ordersRepository.create(
            createCateringOrderSchema.parse({
                event_label: `${prefix}:owner-b`,
                delivery_address: "Gedung Pemilik B",
                total_amount: 9_000_000,
                services: [
                    {
                        service_date: "2026-12-15",
                        meal_period: "malam",
                        portion_count: 100,
                        serving_style: "prasmanan",
                        menu_items: [{ item_name: "Sate Ayam" }],
                    },
                ],
            }),
            ownerB,
        );
    });

    after(async () => {
        await cleanupOrdersByPrefix(prefix);
        await cleanupUsersByPrefix(prefix);
    });

    it("mengelompokkan pesanan lintas bulan ke MIN(service_date), menjumlahkan nominal/porsi, dan mengisolasi owner", async () => {
        const rows = await recapRepository.getMonthlyAggregates(
            { from: "2026-11", to: "2026-12" },
            ownerA,
        );

        expect(rows).to.deep.equal([
            {
                month: "2026-11",
                orders: 1,
                portions: 65,
                nominal: "2500000",
                pagi: 40,
                siang: 0,
                malam: 25,
                prasmanan: 40,
                nasi_kotak: 25,
                lainnya: 0,
                tidak_disebutkan: 0,
            },
            {
                month: "2026-12",
                orders: 2,
                portions: 65,
                nominal: "1200000",
                pagi: 20,
                siang: 45,
                malam: 0,
                prasmanan: 0,
                nasi_kotak: 15,
                lainnya: 20,
                tidak_disebutkan: 30,
            },
        ]);
    });

    it("mengembalikan array kosong untuk rentang bulan tanpa pesanan", async () => {
        const rows = await recapRepository.getMonthlyAggregates(
            { from: "2027-01", to: "2027-02" },
            ownerA,
        );

        expect(rows).to.deep.equal([]);
    });
});
