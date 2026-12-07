import { cleanupOrdersByPrefix, cleanupUsersByPrefix, testLabel } from "@tests/helpers/db.js";
import { expect } from "chai";
import { pool, query } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgCateringOrdersRepository } from "@/repositories/catering-orders.repository.js";
import { PgUsersRepository } from "@/repositories/users.repository.js";
import {
    type CreateCateringOrderInput,
    createCateringOrderSchema,
} from "@/schemas/services/orders/catering-orders.schema.js";

const prefix = testLabel();
const database = new PostgresDatabase(pool);
const usersRepository = new PgUsersRepository(database);
const repository = new PgCateringOrdersRepository(database);

const buildInput = (
    label: string,
    overrides: Record<string, unknown> = {},
): CreateCateringOrderInput =>
    createCateringOrderSchema.parse({
        event_label: label,
        source_channel: "tiktok",
        delivery_address: "Gedung Uji, Jl. Contoh No. 1",
        total_amount: 1_500_000,
        services: [
            {
                service_date: "2026-12-15",
                meal_period: "siang",
                ready_time: "12:00",
                portion_count: 30,
                serving_style: "prasmanan",
                unit_price: 35_000,
                service_amount: 1_050_000,
                menu_items: [
                    { item_name: "Nasi Putih" },
                    { item_name: "Gurame Goreng", quantity: 5, quantity_unit: "ekor" },
                ],
            },
            {
                service_date: "2026-12-15",
                meal_period: "pagi",
                ready_time: "07:00",
                portion_count: 30,
                menu_items: [{ item_name: "Nasi Uduk" }],
            },
        ],
        ...overrides,
    });

describe("PgCateringOrdersRepository.create (PostgreSQL integration)", function () {
    this.timeout(60_000);

    let userId: string;

    before(async () => {
        userId = (
            await usersRepository.create({
                full_name: "Pemilik Uji",
                email: `${prefix}+owner@example.test`,
                password_hash: "argon2id$test-hash-not-used-for-login",
            })
        ).id;
    });

    after(async () => {
        await cleanupOrdersByPrefix(prefix);
        await cleanupUsersByPrefix(prefix);
    });

    it("menyimpan header, jadwal, dan menu lalu mengembalikan record terurut dengan tipe string", async () => {
        const label = `${prefix}:ok`;
        const created = await repository.create(buildInput(label), userId);

        expect(created.user_id).to.equal(userId);
        expect(created.id).to.be.a("string");
        expect(created.total_amount).to.equal("1500000");
        expect(created.services).to.have.length(2);

        // pagi < siang walau di input siang lebih dulu
        expect(created.services.map((s) => s.meal_period)).to.deep.equal(["pagi", "siang"]);

        const siang = created.services[1];
        expect(siang?.service_date).to.equal("2026-12-15");
        expect(siang?.ready_time).to.equal("12:00");
        expect(siang?.unit_price).to.equal("35000");
        expect(siang?.menu_items.map((m) => m.item_name)).to.deep.equal([
            "Nasi Putih",
            "Gurame Goreng",
        ]);
        expect(siang?.menu_items.map((m) => m.sort_order)).to.deep.equal([1, 2]);
        expect(siang?.menu_items[1]?.quantity).to.equal("5.00");
    });

    it("rollback total saat satu menu_item melanggar constraint (tidak ada baris yatim)", async () => {
        const label = `${prefix}:rollback`;
        // quantity 0 lolos tipe TypeScript tetapi melanggar CHECK di database.
        const input = buildInput(label);
        const badService = input.services[1];
        if (!badService) throw new Error("fixture rusak");
        badService.menu_items = [
            { item_name: "Menu Rusak", quantity: 0, quantity_unit: null, notes: null },
        ];

        let failed = false;
        try {
            await repository.create(input, userId);
        } catch {
            failed = true;
        }
        expect(failed).to.equal(true);

        const orders = await query<{ id: string }>(
            "SELECT id FROM catering_orders WHERE event_label = $1",
            [label],
        );
        expect(orders.rows).to.have.length(0);

        const orphanServices = await query(
            `SELECT 1 FROM order_services s
             LEFT JOIN catering_orders o ON o.id = s.order_id
             WHERE o.id IS NULL AND s.service_date = '2026-12-15' AND s.portion_count = 30
               AND s.created_at > now() - interval '1 minute'`,
        );
        expect(orphanServices.rows).to.have.length(0);

        const orphanMenus = await query(
            `SELECT 1 FROM order_menu_items m
             LEFT JOIN order_services s ON s.id = m.service_id
             WHERE s.id IS NULL AND m.created_at > now() - interval '1 minute'`,
        );
        expect(orphanMenus.rows).to.have.length(0);
    });

    it("findById hanya mengembalikan order milik user tersebut", async () => {
        const created = await repository.create(buildInput(`${prefix}:owner`), userId);

        expect((await repository.findById(created.id, userId))?.id).to.equal(created.id);
        expect(await repository.findById(created.id, "999999999999")).to.equal(null);
    });
});
