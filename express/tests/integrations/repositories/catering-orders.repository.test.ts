import { cleanupOrdersByPrefix, testLabel } from "@tests/helpers/db.js";
import type { OrderFx } from "@tests/helpers/fixtures.js";
import { seedOrder } from "@tests/helpers/seed.js";
import { expect } from "chai";
import { pool } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgCateringOrdersRepository } from "@/repositories/catering-orders.repository.js";
import type { ListCateringOrdersQuery } from "@/schemas/services/orders/catering-orders.schema.js";

const prefix = testLabel();
const repository = new PgCateringOrdersRepository(new PostgresDatabase(pool));

function makeOrder(sourceChannel: "whatsapp" | "tiktok", date: string, itemName: string): OrderFx {
    return {
        event_label: null,
        source_channel: sourceChannel,
        delivery_address: "Gedung Uji, Jl. Contoh No. 1",
        total_amount: 100_000,
        notes: null,
        services: [
            {
                service_date: date,
                meal_period: "siang",
                ready_time: "12:00",
                portion_count: 25,
                serving_style: "nasi_kotak",
                package_name: "Paket Uji",
                unit_price: 4_000,
                service_amount: 100_000,
                notes: null,
                menu_items: [
                    {
                        item_name: itemName,
                        quantity: 25,
                        quantity_unit: "porsi",
                        sort_order: 1,
                        notes: null,
                    },
                ],
            },
        ],
    };
}

const query = (overrides: Partial<ListCateringOrdersQuery> = {}): ListCateringOrdersQuery => ({
    page: 1,
    limit: 20,
    ...overrides,
});

describe("PgCateringOrdersRepository (PostgreSQL integration)", function () {
    this.timeout(60_000);

    after(async () => {
        await cleanupOrdersByPrefix(prefix);
    });

    it("filters by menu text, source channel, and inclusive service date range", async () => {
        const matchingLabel = `${prefix}:matching`;
        const nonMatchingLabel = `${prefix}:other`;
        const matchingItem = `Ayam Bakar ${prefix}`;
        await seedOrder(makeOrder("whatsapp", "2026-12-01", matchingItem), matchingLabel);
        await seedOrder(makeOrder("tiktok", "2026-12-01", matchingItem), nonMatchingLabel);

        const result = await repository.findAll(
            query({
                q: matchingItem,
                source_channel: "whatsapp",
                date_from: "2026-12-01",
                date_to: "2026-12-01",
            }),
        );

        expect(result.pagination.total).to.equal(1);
        expect(result.items).to.have.length(1);
        expect(result.items[0]?.event_label).to.equal(matchingLabel);
        expect(result.items[0]?.services[0]?.menu_items[0]?.item_name).to.equal(matchingItem);
    });

    it("paginates matching orders and returns complete nested services and menu items", async () => {
        await seedOrder(makeOrder("tiktok", "2026-12-02", "Nasi Uduk"), `${prefix}:page-a`);
        await seedOrder(makeOrder("tiktok", "2026-12-03", "Soto Ayam"), `${prefix}:page-b`);

        const firstPage = await repository.findAll(
            query({ q: `${prefix}:page-`, source_channel: "tiktok", limit: 1 }),
        );
        const secondPage = await repository.findAll(
            query({ q: `${prefix}:page-`, source_channel: "tiktok", page: 2, limit: 1 }),
        );

        expect(firstPage.pagination).to.deep.equal({
            page: 1,
            limit: 1,
            total: 2,
            total_pages: 2,
        });
        expect(firstPage.items).to.have.length(1);
        expect(secondPage.items).to.have.length(1);
        expect(firstPage.items[0]?.id).not.to.equal(secondPage.items[0]?.id);
        expect(firstPage.items[0]?.services).to.have.length(1);
        expect(firstPage.items[0]?.services[0]?.menu_items).to.have.length(1);
    });

    it("returns an empty page with zero total pages when nothing matches", async () => {
        const result = await repository.findAll(query({ q: `${prefix}:no-matching-order` }));

        expect(result.items).to.deep.equal([]);
        expect(result.pagination.total).to.equal(0);
        expect(result.pagination.total_pages).to.equal(0);
    });
});
