import { cleanupOrders, insertOrder, testLabel } from "@tests/helpers/db.js";
import { expect } from "chai";
import { pool, query } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgOrderServicesRepository } from "@/repositories/order-services.repository.js";
import type { CreateOrderServiceInput } from "@/schemas/services/orders/order-services.schema.js";

const repository = new PgOrderServicesRepository(new PostgresDatabase(pool));

const menu = (item_name: string, sort_order?: number) => ({
    item_name,
    quantity: null,
    quantity_unit: null,
    ...(sort_order === undefined ? {} : { sort_order }),
    notes: null,
});

function createInput(overrides: Partial<CreateOrderServiceInput> = {}): CreateOrderServiceInput {
    return {
        service_date: "2026-12-01",
        meal_period: "siang",
        ready_time: "12:00",
        portion_count: 20,
        serving_style: "prasmanan",
        package_name: "Paket A",
        unit_price: 35_000,
        service_amount: null,
        notes: null,
        menu_items: [menu("Nasi Putih", 1)],
        ...overrides,
    };
}

async function withOrder<T>(run: (orderId: string) => Promise<T>): Promise<T> {
    const label = testLabel();
    const orderId = await insertOrder(label);
    try {
        return await run(orderId);
    } finally {
        await cleanupOrders(label);
    }
}

describe("PgOrderServicesRepository (PostgreSQL integration)", function () {
    this.timeout(60_000);

    it("checks parent existence without exposing database details", async () => {
        await withOrder(async (orderId) => {
            expect(await repository.orderExists(orderId)).to.equal(true);
            expect(await repository.orderExists("999999999999")).to.equal(false);
        });
    });

    it("creates a service and persists its menu items in the same transaction", async () => {
        await withOrder(async (orderId) => {
            const created = await repository.create(
                orderId,
                createInput({
                    menu_items: [
                        { ...menu("Es Dawet", 2), quantity: 40.5, quantity_unit: "porsi" },
                        menu("Nasi Putih", 1),
                    ],
                }),
            );

            expect(created.id).to.be.a("string");
            expect(created.order_id).to.equal(orderId);
            expect(created.service_date).to.equal("2026-12-01");
            expect(created.ready_time).to.equal("12:00");
            expect(created.unit_price).to.equal("35000");
            expect(created.menu_items.map((item) => item.item_name)).to.deep.equal([
                "Nasi Putih",
                "Es Dawet",
            ]);
            expect(created.menu_items[1]?.quantity).to.equal("40.50");
        });
    });

    it("returns an empty menu array when a service has no menu items", async () => {
        await withOrder(async (orderId) => {
            const created = await repository.create(orderId, createInput({ menu_items: [] }));
            expect(created.menu_items).to.deep.equal([]);
        });
    });

    it("lists services ordered by date then meal period and attaches each menu", async () => {
        await withOrder(async (orderId) => {
            const night = await repository.create(
                orderId,
                createInput({
                    service_date: "2026-12-02",
                    meal_period: "malam",
                    menu_items: [menu("Malam")],
                }),
            );
            const noon = await repository.create(
                orderId,
                createInput({
                    service_date: "2026-12-01",
                    meal_period: "siang",
                    menu_items: [menu("Siang")],
                }),
            );
            const morning = await repository.create(
                orderId,
                createInput({
                    service_date: "2026-12-01",
                    meal_period: "pagi",
                    menu_items: [menu("Pagi")],
                }),
            );

            const rows = await repository.findAllByOrderId(orderId);

            expect(rows.map((row) => row.id)).to.deep.equal([morning.id, noon.id, night.id]);
            expect(rows.map((row) => row.menu_items[0]?.item_name)).to.deep.equal([
                "Pagi",
                "Siang",
                "Malam",
            ]);
        });
    });

    it("scopes findById, update, and delete to the supplied parent order", async () => {
        const label = testLabel();
        const otherLabel = testLabel();
        const orderId = await insertOrder(label);
        const otherOrderId = await insertOrder(otherLabel);
        try {
            const created = await repository.create(orderId, createInput());

            expect(await repository.findById(otherOrderId, created.id)).to.equal(null);
            expect(
                await repository.update(otherOrderId, created.id, { portion_count: 99 }),
            ).to.equal(null);
            expect(await repository.delete(otherOrderId, created.id)).to.equal(false);

            const unchanged = await repository.findById(orderId, created.id);
            expect(unchanged?.portion_count).to.equal(20);
        } finally {
            await cleanupOrders(label);
            await cleanupOrders(otherLabel);
        }
    });

    it("updates only provided scalar fields and preserves omitted menu_items", async () => {
        await withOrder(async (orderId) => {
            const created = await repository.create(orderId, createInput());
            const updated = await repository.update(orderId, created.id, { portion_count: 80 });

            expect(updated?.portion_count).to.equal(80);
            expect(updated?.meal_period).to.equal("siang");
            expect(updated?.menu_items.map((item) => item.item_name)).to.deep.equal(["Nasi Putih"]);
        });
    });

    it("replaces menu_items when supplied and clears all items for an empty array", async () => {
        await withOrder(async (orderId) => {
            const created = await repository.create(orderId, createInput());
            const replaced = await repository.update(orderId, created.id, {
                menu_items: [menu("Ayam Bakar"), menu("Sambal")],
            });
            expect(replaced?.menu_items.map((item) => item.item_name)).to.deep.equal([
                "Ayam Bakar",
                "Sambal",
            ]);

            const cleared = await repository.update(orderId, created.id, { menu_items: [] });
            expect(cleared?.menu_items).to.deep.equal([]);
        });
    });

    it("returns null when updating a missing service", async () => {
        await withOrder(async (orderId) => {
            expect(
                await repository.update(orderId, "999999999999", { portion_count: 10 }),
            ).to.equal(null);
        });
    });

    it("deletes a service and relies on the foreign-key cascade for menu items", async () => {
        await withOrder(async (orderId) => {
            const created = await repository.create(orderId, createInput());
            expect(await repository.delete(orderId, created.id)).to.equal(true);
            expect(await repository.delete(orderId, created.id)).to.equal(false);

            const items = await query("SELECT id FROM order_menu_items WHERE service_id = $1", [
                created.id,
            ]);
            expect(items.rowCount).to.equal(0);
        });
    });

    it("rolls back service creation when inserting a menu item violates a database constraint", async () => {
        await withOrder(async (orderId) => {
            const error = await repository
                .create(orderId, createInput({ menu_items: [menu("   ")] }))
                .then(
                    () => null,
                    (reason: unknown) => reason,
                );

            expect(error).to.be.instanceOf(Error);
            expect((error as Error & { code?: string }).code).to.equal("23514");
            const count = await query<{ count: string }>(
                "SELECT count(*) AS count FROM order_services WHERE order_id = $1",
                [orderId],
            );
            expect(count.rows[0]?.count).to.equal("0");
        });
    });

    it("rolls back scalar updates and menu deletion if menu replacement fails", async () => {
        await withOrder(async (orderId) => {
            const created = await repository.create(orderId, createInput());
            const error = await repository
                .update(orderId, created.id, {
                    portion_count: 99,
                    menu_items: [menu("   ")],
                })
                .then(
                    () => null,
                    (reason: unknown) => reason,
                );

            expect(error).to.be.instanceOf(Error);
            expect((error as Error & { code?: string }).code).to.equal("23514");
            const unchanged = await repository.findById(orderId, created.id);
            expect(unchanged?.portion_count).to.equal(20);
            expect(unchanged?.menu_items.map((item) => item.item_name)).to.deep.equal([
                "Nasi Putih",
            ]);
        });
    });
});
