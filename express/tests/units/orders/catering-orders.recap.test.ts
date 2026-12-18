import { readFileSync } from "node:fs";
import { expect } from "chai";
import type { RequestHandler } from "express";
import { Router } from "express";
import request from "supertest";
import { createApp } from "@/app.factory.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import { OrderRecapController } from "@/controllers/order-recap.controller.js";
import { UnauthorizedError } from "@/errors/http-error.js";
import { requireAuth } from "@/middlewares/require-auth.js";
import type {
    MonthlyRecapAggregateRow,
    OrderRecapRepository,
} from "@/repositories/order-recap.repository.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import type { RecapQuery } from "@/schemas/services/orders/catering-orders.schema.js";
import type { CateringOrdersUseCase } from "@/services/catering-orders.service.js";
import {
    buildMonthlyRecapResponse,
    enumerateRecapMonths,
    OrderRecapService,
} from "@/services/order-recap.service.js";

interface RecapFixture {
    orders: Array<{
        key: string;
        order: {
            total_amount: number | null;
            services: Array<{
                service_date: string;
                meal_period: "pagi" | "siang" | "malam";
                portion_count: number;
                serving_style: "prasmanan" | "nasi_kotak" | "lainnya" | null;
            }>;
        };
    }>;
    expected: Array<{
        month: string;
        orders: number;
        portions: number;
        nominal: number;
    }>;
    expected_empty_month: {
        month: string;
        orders: number;
        portions: number;
        nominal: number;
    };
}

function loadRecapFixture(): RecapFixture {
    const raw = readFileSync(new URL("../../fixtures/orders/recap.json", import.meta.url), "utf8");
    return JSON.parse(raw) as RecapFixture;
}

/** Menghasilkan baris agregat DB dari daftar pesanan mentah mengikuti aturan CTE MIN(service_date). */
function aggregateFixtureOrders(
    orders: RecapFixture["orders"],
    from: string,
    to: string,
): MonthlyRecapAggregateRow[] {
    const buckets = new Map<string, MonthlyRecapAggregateRow>();

    for (const { order } of orders) {
        const sortedDates = order.services.map((s) => s.service_date).sort();
        const earliestMonth = sortedDates[0]?.slice(0, 7);
        if (!earliestMonth || earliestMonth < from || earliestMonth > to) continue;

        const bucket = buckets.get(earliestMonth) ?? {
            month: earliestMonth,
            orders: 0,
            portions: 0,
            nominal: "0",
            pagi: 0,
            siang: 0,
            malam: 0,
            prasmanan: 0,
            nasi_kotak: 0,
            lainnya: 0,
            tidak_disebutkan: 0,
        };

        bucket.orders += 1;
        bucket.nominal = (BigInt(bucket.nominal) + BigInt(order.total_amount ?? 0)).toString();

        for (const svc of order.services) {
            bucket.portions += svc.portion_count;
            bucket[svc.meal_period] += svc.portion_count;
            const styleKey = svc.serving_style ?? "tidak_disebutkan";
            bucket[styleKey] += svc.portion_count;
        }

        buckets.set(earliestMonth, bucket);
    }

    return Array.from(buckets.values()).sort((a, b) => a.month.localeCompare(b.month));
}

function makeRecapHttpApp(
    options: { rows?: MonthlyRecapAggregateRow[]; authenticated?: boolean } = {},
) {
    const repoCalls: Array<{ query: RecapQuery; ownerId: string }> = [];
    const getByIdCalls: string[] = [];

    const repository: OrderRecapRepository = {
        getMonthlyAggregates: async (query, ownerId) => {
            repoCalls.push({ query, ownerId });
            return options.rows ?? [];
        },
    };
    const recapService = new OrderRecapService(repository);

    const ordersService: CateringOrdersUseCase = {
        list: async () => {
            throw new Error("list tidak dipakai");
        },
        create: async () => {
            throw new Error("create tidak dipakai");
        },
        getById: async (orderId) => {
            getByIdCalls.push(orderId);
            throw new Error("getById tidak boleh menangkap /recap");
        },
        update: async () => {
            throw new Error("update tidak dipakai");
        },
        delete: async () => {
            throw new Error("delete tidak dipakai");
        },
    };

    const guard: RequestHandler = (_request, _response, next) => next();
    const authGuard: RequestHandler =
        options.authenticated === false
            ? requireAuth({
                  authenticate: async () => {
                      throw new UnauthorizedError("INVALID_SESSION", "Sesi tidak valid");
                  },
              })
            : (_request, response, next) => {
                  response.locals.auth = {
                      session_id: "10",
                      user: { id: "42", full_name: "Owner", email: "owner@example.test" },
                      expires_at: new Date("2026-12-30T00:00:00.000Z"),
                  };
                  next();
              };

    const app = createApp({
        authRouter: Router(),
        usersRouter: Router(),
        cateringOrdersRouter: createCateringOrdersRouter(
            new CateringOrdersController(ordersService),
            guard,
            { orderRecapController: new OrderRecapController(recapService) },
        ),
        orderServicesRouter: Router(),
        checkDatabase: async () => undefined,
        orderGuards: {
            requireAuth: authGuard,
            requireOrderOwner: guard,
        },
    });

    return { app, repoCalls, getByIdCalls };
}

describe("OrderRecapService & buildMonthlyRecapResponse", () => {
    it("menghasilkan angka yang sama persis dengan fixture recap.json termasuk bulan kosong bernilai 0", async () => {
        const fixture = loadRecapFixture();
        const rows = aggregateFixtureOrders(fixture.orders, "2026-10", "2026-12");

        const service = new OrderRecapService({
            getMonthlyAggregates: async () => rows,
        });

        const result = await service.getRecap({ from: "2026-10", to: "2026-12" }, "1");

        expect(result.from).to.equal("2026-10");
        expect(result.to).to.equal("2026-12");
        expect(result.items).to.have.length(3);

        expect(result.items[0]).to.deep.equal({
            month: fixture.expected[0].month,
            orders: fixture.expected[0].orders,
            portions: fixture.expected[0].portions,
            nominal: String(fixture.expected[0].nominal),
            by_meal_period: { pagi: 40, siang: 140, malam: 0 },
            by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 180 },
        });
        expect(result.items[1]).to.deep.equal({
            month: fixture.expected[1].month,
            orders: fixture.expected[1].orders,
            portions: fixture.expected[1].portions,
            nominal: String(fixture.expected[1].nominal),
            by_meal_period: { pagi: 0, siang: 30, malam: 65 },
            by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 95 },
        });
        expect(result.items[2]).to.deep.equal({
            month: fixture.expected_empty_month.month,
            orders: fixture.expected_empty_month.orders,
            portions: fixture.expected_empty_month.portions,
            nominal: String(fixture.expected_empty_month.nominal),
            by_meal_period: { pagi: 0, siang: 0, malam: 0 },
            by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
        });

        expect(result.summary).to.deep.equal({
            orders: 4,
            portions: 275,
            nominal: "7455000",
        });
    });

    it("menghitung pesanan lintas bulan pada MIN(service_date) dan menjumlahkan nominal BigInt", () => {
        const crossMonthOrders: RecapFixture["orders"] = [
            {
                key: "multi",
                order: {
                    total_amount: 4_000_000,
                    services: [
                        {
                            service_date: "2026-10-31",
                            meal_period: "malam",
                            portion_count: 50,
                            serving_style: "prasmanan",
                        },
                        {
                            service_date: "2026-11-01",
                            meal_period: "pagi",
                            portion_count: 50,
                            serving_style: "nasi_kotak",
                        },
                    ],
                },
            },
        ];

        const rows = aggregateFixtureOrders(crossMonthOrders, "2026-10", "2026-11");
        const recap = buildMonthlyRecapResponse("2026-10", "2026-11", rows);

        expect(recap.items[0]).to.include({ month: "2026-10", orders: 1, portions: 100 });
        expect(recap.items[1]).to.include({
            month: "2026-11",
            orders: 0,
            portions: 0,
            nominal: "0",
        });

        const hugeSum = buildMonthlyRecapResponse("2026-11", "2026-12", [
            {
                month: "2026-11",
                orders: 1,
                portions: 10,
                nominal: "9007199254740993",
                pagi: 10,
                siang: 0,
                malam: 0,
                prasmanan: 10,
                nasi_kotak: 0,
                lainnya: 0,
                tidak_disebutkan: 0,
            },
            {
                month: "2026-12",
                orders: 1,
                portions: 20,
                nominal: "1000",
                pagi: 0,
                siang: 20,
                malam: 0,
                prasmanan: 0,
                nasi_kotak: 20,
                lainnya: 0,
                tidak_disebutkan: 0,
            },
        ]);
        expect(hugeSum.summary.nominal).to.equal("9007199254741993");
        expect(enumerateRecapMonths("2026-11", "2027-02")).to.deep.equal([
            "2026-11",
            "2026-12",
            "2027-01",
            "2027-02",
        ]);
    });
});

describe("GET /api/v1/orders/recap (HTTP)", () => {
    it("mengembalikan 200 dengan scope user sesi dan tidak tertangkap /:orderId", async () => {
        const fixture = loadRecapFixture();
        const rows = aggregateFixtureOrders(fixture.orders, "2026-10", "2026-12");
        const { app, repoCalls, getByIdCalls } = makeRecapHttpApp({ rows });

        const response = await request(app).get("/api/v1/orders/recap?from=2026-10&to=2026-12");

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
        expect(response.body.data.items).to.have.length(3);
        expect(response.body.data.summary).to.deep.equal({
            orders: 4,
            portions: 275,
            nominal: "7455000",
        });
        expect(repoCalls).to.deep.equal([
            { query: { from: "2026-10", to: "2026-12" }, ownerId: "42" },
        ]);
        expect(getByIdCalls).to.have.length(0);
    });

    it("menolak query tidak valid dengan 400 VALIDATION_ERROR", async () => {
        const queries = [
            "",
            "?from=2026-10",
            "?to=2026-12",
            "?from=2026-13&to=2026-12",
            "?from=2026-1&to=2026-12",
            "?from=2026-12&to=2026-10",
        ];

        for (const queryString of queries) {
            const { app, repoCalls } = makeRecapHttpApp();
            const response = await request(app).get(`/api/v1/orders/recap${queryString}`);

            expect(response.status, queryString).to.equal(400);
            expect(response.body.error.code).to.equal("VALIDATION_ERROR");
            expect(repoCalls).to.have.length(0);
        }
    });

    it("menolak rentang bulan melebihi 60 bulan dengan 400 dan mengizinkan batas tepat 60 bulan", async () => {
        const { app: overApp, repoCalls: overCalls } = makeRecapHttpApp();
        const overRes = await request(overApp).get("/api/v1/orders/recap?from=2020-01&to=2026-12");

        expect(overRes.status).to.equal(400);
        expect(overRes.body.error.code).to.equal("VALIDATION_ERROR");
        expect(overCalls).to.have.length(0);

        const { app: exactApp, repoCalls: exactCalls } = makeRecapHttpApp();
        const exactRes = await request(exactApp).get(
            "/api/v1/orders/recap?from=2022-01&to=2026-12",
        );

        expect(exactRes.status).to.equal(200);
        expect(exactRes.body.data.items).to.have.length(60);
        expect(exactCalls).to.have.length(1);
    });

    it("tanpa sesi mengembalikan 401 dan tidak memanggil repository", async () => {
        const { app, repoCalls } = makeRecapHttpApp({ authenticated: false });

        const response = await request(app).get("/api/v1/orders/recap?from=2026-10&to=2026-12");

        expect(response.status).to.equal(401);
        expect(repoCalls).to.have.length(0);
    });
});
