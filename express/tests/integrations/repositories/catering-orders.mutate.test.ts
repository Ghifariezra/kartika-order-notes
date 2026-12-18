import { cleanupOrdersByPrefix, cleanupUsersByPrefix, testLabel } from "@tests/helpers/db.js";
import { expect } from "chai";
import { pool, query } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgCateringOrdersRepository } from "@/repositories/catering-orders.repository.js";
import { PgUsersRepository } from "@/repositories/users.repository.js";
import {
    createCateringOrderSchema,
    updateCateringOrderSchema,
} from "@/schemas/services/orders/catering-orders.schema.js";

const prefix = testLabel();
const database = new PostgresDatabase(pool);
const usersRepository = new PgUsersRepository(database);
const repository = new PgCateringOrdersRepository(database);

describe("PgCateringOrdersRepository.update & delete (PostgreSQL integration)", function () {
    this.timeout(60_000);

    let ownerA: string;
    let ownerB: string;

    before(async () => {
        ownerA = (
            await usersRepository.create({
                full_name: "Pemilik Mutasi A",
                email: `${prefix}+owner-a@example.test`,
                password_hash: "argon2id$test-hash-not-used-for-login",
            })
        ).id;
        ownerB = (
            await usersRepository.create({
                full_name: "Pemilik Mutasi B",
                email: `${prefix}+owner-b@example.test`,
                password_hash: "argon2id$test-hash-not-used-for-login",
            })
        ).id;
    });

    after(async () => {
        await cleanupOrdersByPrefix(prefix);
        await cleanupUsersByPrefix(prefix);
    });

    it("update memperbarui sebagian kolom header, mengosongkan nullable dengan null, dan menjaga isolasi owner", async () => {
        const created = await repository.create(
            createCateringOrderSchema.parse({
                event_label: `${prefix}:awal`,
                source_channel: "whatsapp",
                delivery_address: "Gedung Awal",
                total_amount: 1_500_000,
                notes: "Catatan awal",
                services: [
                    {
                        service_date: "2026-12-20",
                        meal_period: "siang",
                        portion_count: 30,
                        menu_items: [{ item_name: "Nasi Uduk" }],
                    },
                ],
            }),
            ownerA,
        );

        // Owner lain tidak bisa mengubah pesanan ownerA.
        const forbidden = await repository.update(
            created.id,
            ownerB,
            updateCateringOrderSchema.parse({ delivery_address: "Disusupi" }),
        );
        expect(forbidden).to.equal(null);

        const updated = await repository.update(
            created.id,
            ownerA,
            updateCateringOrderSchema.parse({
                delivery_address: "Gedung Terbaru",
                source_channel: null,
                total_amount: 2_000_000,
                notes: null,
            }),
        );

        expect(updated?.id).to.equal(created.id);
        expect(updated?.event_label).to.equal(`${prefix}:awal`);
        expect(updated?.delivery_address).to.equal("Gedung Terbaru");
        expect(updated?.source_channel).to.equal(null);
        expect(updated?.total_amount).to.equal("2000000");
        expect(updated?.notes).to.equal(null);
        expect(updated?.services).to.have.length(1);
    });

    it("delete mengisolasi owner dan menghapus pesanan beserta cascade services dan menu_items", async () => {
        const created = await repository.create(
            createCateringOrderSchema.parse({
                event_label: `${prefix}:hapus`,
                delivery_address: "Gedung Hapus",
                services: [
                    {
                        service_date: "2026-12-21",
                        meal_period: "pagi",
                        portion_count: 20,
                        menu_items: [{ item_name: "Soto Ayam" }],
                    },
                ],
            }),
            ownerA,
        );
        const serviceId = created.services[0]?.id;
        expect(serviceId).to.be.a("string");

        // Owner lain tidak boleh menghapus.
        expect(await repository.delete(created.id, ownerB)).to.equal(false);
        expect(await repository.delete(created.id, ownerA)).to.equal(true);
        expect(await repository.findById(created.id, ownerA)).to.equal(null);

        const servicesLeft = await query("SELECT 1 FROM order_services WHERE order_id = $1", [
            created.id,
        ]);
        const menusLeft = await query("SELECT 1 FROM order_menu_items WHERE service_id = $1", [
            serviceId,
        ]);
        expect(servicesLeft.rows).to.have.length(0);
        expect(menusLeft.rows).to.have.length(0);
    });
});
