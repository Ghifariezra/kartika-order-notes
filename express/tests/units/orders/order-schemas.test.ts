import { expect } from "chai";
import {
    createCateringOrderSchema,
    listCateringOrdersQuerySchema,
    recapQuerySchema,
    SOURCE_CHANNELS,
    updateCateringOrderSchema,
} from "@/schemas/services/orders/catering-orders.schema.js";
import {
    createOrderMenuItemSchema,
    updateOrderMenuItemSchema,
} from "@/schemas/services/orders/order-menu-items.schema.js";
import {
    createOrderServiceSchema,
    MEAL_PERIODS,
    SERVING_STYLES,
    updateOrderServiceSchema,
} from "@/schemas/services/orders/order-services.schema.js";
import {
    bigintIdSchema,
    INT_MAX,
    money,
    notesSchema,
} from "@/schemas/services/orders/shared.schema.js";

const validService = {
    service_date: "2026-12-01",
    meal_period: "siang",
    portion_count: 1,
};

const validMenuItem = { item_name: "Nasi Putih" };
const validOrder = { delivery_address: "Jl. Melati No. 1", services: [validService] };

function expectValid(result: { success: boolean }, label: string) {
    expect(result.success, label).to.equal(true);
}

function expectInvalid(result: { success: boolean }, label: string) {
    expect(result.success, label).to.equal(false);
}

describe("order schemas — EP and BVA", () => {
    describe("shared scalar schemas", () => {
        it("accepts the positive BIGINT ID equivalence class including the database maximum", () => {
            for (const id of ["1", "9", "9223372036854775807"]) {
                expectValid(bigintIdSchema.safeParse(id), `id=${id}`);
            }
        });

        it("rejects zero, signs, decimals, leading zeroes, whitespace, and BIGINT overflow", () => {
            for (const id of ["0", "-1", "+1", "1.0", "01", " 1", "9223372036854775808", ""]) {
                expectInvalid(bigintIdSchema.safeParse(id), `id=${id}`);
            }
        });

        it("accepts non-negative integer money and rejects negative or fractional values", () => {
            for (const amount of [0, 1, Number.MAX_SAFE_INTEGER]) {
                expectValid(money("amount").safeParse(amount), `amount=${amount}`);
            }
            for (const amount of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
                expectInvalid(money("amount").safeParse(amount), `amount=${amount}`);
            }
        });

        it("enforces the notes length boundary and trims surrounding whitespace", () => {
            expectValid(notesSchema.safeParse("x".repeat(2000)), "2000 characters");
            expectInvalid(notesSchema.safeParse("x".repeat(2001)), "2001 characters");
            expect(notesSchema.parse("  catatan  ")).to.equal("catatan");
        });
    });

    describe("create order service schema", () => {
        it("requires service_date, meal_period, and portion_count and supplies stable defaults", () => {
            const parsed = createOrderServiceSchema.safeParse(validService);
            expectValid(parsed, "minimal valid service");
            if (parsed.success) {
                expect(parsed.data).to.include({
                    ready_time: null,
                    serving_style: null,
                    package_name: null,
                    unit_price: null,
                    service_amount: null,
                    notes: null,
                });
                expect(parsed.data.menu_items).to.deep.equal([]);
            }
        });

        it("accepts each meal period equivalence class and rejects unknown values", () => {
            for (const meal_period of MEAL_PERIODS) {
                expectValid(
                    createOrderServiceSchema.safeParse({ ...validService, meal_period }),
                    meal_period,
                );
            }
            expectInvalid(
                createOrderServiceSchema.safeParse({ ...validService, meal_period: "subuh" }),
                "unsupported meal period",
            );
        });

        it("validates calendar dates including leap-day boundaries", () => {
            for (const service_date of ["2024-02-29", "2026-12-01"]) {
                expectValid(
                    createOrderServiceSchema.safeParse({ ...validService, service_date }),
                    service_date,
                );
            }
            for (const service_date of ["2023-02-29", "2026-02-30", "01-12-2026", "2026-13-01"]) {
                expectInvalid(
                    createOrderServiceSchema.safeParse({ ...validService, service_date }),
                    service_date,
                );
            }
        });

        it("accepts time endpoints 00:00 and 23:59 but rejects values outside HH:MM", () => {
            for (const ready_time of ["00:00", "23:59"]) {
                expectValid(
                    createOrderServiceSchema.safeParse({ ...validService, ready_time }),
                    ready_time,
                );
            }
            for (const ready_time of ["24:00", "23:60", "9:00", "12:00:00", ""]) {
                expectInvalid(
                    createOrderServiceSchema.safeParse({ ...validService, ready_time }),
                    ready_time,
                );
            }
        });

        it("tests portion_count at 0, 1, INTEGER max, max+1, and fractional values", () => {
            for (const [portion_count, valid] of [
                [0, false],
                [1, true],
                [INT_MAX, true],
                [INT_MAX + 1, false],
                [1.5, false],
            ] as const) {
                const result = createOrderServiceSchema.safeParse({
                    ...validService,
                    portion_count,
                });
                expect(result.success, `portion_count=${portion_count}`).to.equal(valid);
            }
        });

        it("accepts all supported serving styles and nullable absence", () => {
            for (const serving_style of [...SERVING_STYLES, null]) {
                expectValid(
                    createOrderServiceSchema.safeParse({ ...validService, serving_style }),
                    `serving_style=${serving_style}`,
                );
            }
        });

        it("rejects package names beyond 120 characters and accepts the boundary", () => {
            expectValid(
                createOrderServiceSchema.safeParse({
                    ...validService,
                    package_name: "P".repeat(120),
                }),
                "package name length 120",
            );
            expectInvalid(
                createOrderServiceSchema.safeParse({
                    ...validService,
                    package_name: "P".repeat(121),
                }),
                "package name length 121",
            );
        });
    });

    describe("menu item schemas", () => {
        it("trims item_name and enforces its 1..180 character boundary", () => {
            expect(createOrderMenuItemSchema.parse({ item_name: "  Nasi  " }).item_name).to.equal(
                "Nasi",
            );
            expectValid(
                createOrderMenuItemSchema.safeParse({ item_name: "X".repeat(180) }),
                "180 chars",
            );
            expectInvalid(
                createOrderMenuItemSchema.safeParse({ item_name: "X".repeat(181) }),
                "181 chars",
            );
            expectInvalid(
                createOrderMenuItemSchema.safeParse({ item_name: "   " }),
                "blank after trim",
            );
        });

        it("accepts NUMERIC(10,2) quantity boundaries and rejects zero, negative, overflow, or extra precision", () => {
            for (const quantity of [0.01, 0.29, 1, 40.5, 99_999_999.99]) {
                expectValid(
                    createOrderMenuItemSchema.safeParse({ ...validMenuItem, quantity }),
                    `quantity=${quantity}`,
                );
            }
            for (const quantity of [0, -0.01, 0.001, 99_999_999.999, 100_000_000]) {
                expectInvalid(
                    createOrderMenuItemSchema.safeParse({ ...validMenuItem, quantity }),
                    `quantity=${quantity}`,
                );
            }
        });

        it("tests sort_order boundaries for PostgreSQL SMALLINT", () => {
            for (const [sort_order, valid] of [
                [1, true],
                [32_767, true],
                [0, false],
                [-1, false],
                [32_768, false],
                [1.5, false],
            ] as const) {
                expect(
                    createOrderMenuItemSchema.safeParse({ ...validMenuItem, sort_order }).success,
                    `sort_order=${sort_order}`,
                ).to.equal(valid);
            }
        });

        it("enforces quantity_unit length and rejects blank units", () => {
            expectValid(
                createOrderMenuItemSchema.safeParse({
                    ...validMenuItem,
                    quantity_unit: "x".repeat(24),
                }),
                "unit length 24",
            );
            expectInvalid(
                createOrderMenuItemSchema.safeParse({
                    ...validMenuItem,
                    quantity_unit: "x".repeat(25),
                }),
                "unit length 25",
            );
            expectInvalid(
                createOrderMenuItemSchema.safeParse({ ...validMenuItem, quantity_unit: "   " }),
                "blank unit",
            );
        });

        it("rejects empty PATCH and accepts explicit nullable clearing", () => {
            expectInvalid(updateOrderMenuItemSchema.safeParse({}), "empty PATCH");
            expectValid(
                updateOrderMenuItemSchema.safeParse({ quantity: null, notes: null }),
                "nullable fields can be cleared",
            );
            expectInvalid(updateOrderServiceSchema.safeParse({}), "empty service PATCH");
            expectValid(
                updateOrderServiceSchema.safeParse({ ready_time: null, menu_items: [] }),
                "clear time and menu",
            );
        });
    });

    describe("catering order schemas", () => {
        it("enforces delivery_address and event_label length boundaries", () => {
            expectValid(
                createCateringOrderSchema.safeParse({
                    ...validOrder,
                    event_label: "E".repeat(160),
                    delivery_address: "A".repeat(500),
                }),
                "maximum field lengths",
            );
            expectInvalid(
                createCateringOrderSchema.safeParse({
                    ...validOrder,
                    event_label: "E".repeat(161),
                }),
                "event_label 161",
            );
            expectInvalid(
                createCateringOrderSchema.safeParse({
                    ...validOrder,
                    delivery_address: "A".repeat(501),
                }),
                "delivery_address 501",
            );
            expectInvalid(
                createCateringOrderSchema.safeParse({ ...validOrder, delivery_address: "   " }),
                "blank delivery address",
            );
        });

        it("accepts supported source channels and nullable unknown source", () => {
            for (const source_channel of [...SOURCE_CHANNELS, null]) {
                expectValid(
                    createCateringOrderSchema.safeParse({ ...validOrder, source_channel }),
                    `source_channel=${source_channel}`,
                );
            }
            expectInvalid(
                createCateringOrderSchema.safeParse({ ...validOrder, source_channel: "telepon" }),
                "unsupported source channel",
            );
        });

        it("requires at least one service in a newly-created catering order", () => {
            expectValid(createCateringOrderSchema.safeParse(validOrder), "one service");
            expectInvalid(
                createCateringOrderSchema.safeParse({ ...validOrder, services: [] }),
                "zero services",
            );
        });

        it("rejects empty order PATCH and accepts explicit null for nullable fields", () => {
            expectInvalid(updateCateringOrderSchema.safeParse({}), "empty order PATCH");
            expectValid(
                updateCateringOrderSchema.safeParse({ event_label: null, total_amount: null }),
                "nullable fields",
            );
        });

        it("applies list pagination defaults and tests limit boundaries", () => {
            expect(listCateringOrdersQuerySchema.parse({})).to.include({ page: 1, limit: 20 });
            for (const limit of [1, 100]) {
                expectValid(listCateringOrdersQuerySchema.safeParse({ limit }), `limit=${limit}`);
            }
            for (const limit of [0, 101]) {
                expectInvalid(listCateringOrdersQuerySchema.safeParse({ limit }), `limit=${limit}`);
            }
            expectInvalid(listCateringOrdersQuerySchema.safeParse({ page: 0 }), "page=0");
        });

        it("validates list date range and recap month range", () => {
            expectValid(
                listCateringOrdersQuerySchema.safeParse({
                    date_from: "2026-01-01",
                    date_to: "2026-01-31",
                }),
                "ordered date range",
            );
            expectInvalid(
                listCateringOrdersQuerySchema.safeParse({
                    date_from: "2026-02-01",
                    date_to: "2026-01-31",
                }),
                "reversed date range",
            );
            expectValid(
                recapQuerySchema.safeParse({ from: "2026-01", to: "2026-12" }),
                "valid recap range",
            );
            expectInvalid(
                recapQuerySchema.safeParse({ from: "2026-13", to: "2026-12" }),
                "invalid month",
            );
            expectInvalid(
                recapQuerySchema.safeParse({ from: "2026-12", to: "2026-01" }),
                "reversed recap range",
            );
        });
    });
});
