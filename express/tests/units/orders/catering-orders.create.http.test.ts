import { createCateringOrdersHttpTestApp } from "@tests/helpers/catering-orders-http-app.js";
import { expect } from "chai";
import { Router } from "express";
import request from "supertest";
import { createApp } from "@/app.factory.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import { UnauthorizedError } from "@/errors/http-error.js";
import { requireAuth } from "@/middlewares/require-auth.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import type { CreateCateringOrderInput } from "@/schemas/services/orders/catering-orders.schema.js";
import type { CateringOrdersUseCase } from "@/services/catering-orders.service.js";

const validBody = {
    event_label: "Seminar Sehari",
    source_channel: "tiktok",
    delivery_address: "Gedung Serbaguna Contoh, Jl. Seminar No. 3, Jakarta Pusat",
    total_amount: 1_500_000,
    services: [
        {
            service_date: "2026-12-15",
            meal_period: "pagi",
            ready_time: "07:00",
            portion_count: 30,
            serving_style: "nasi_kotak",
            package_name: "Paket Sarapan",
            unit_price: 15_000,
            service_amount: 450_000,
            menu_items: [{ item_name: "Nasi Uduk" }, { item_name: "Telur Balado" }],
        },
    ],
};

describe("POST /api/v1/orders (HTTP)", () => {
    it("mengembalikan 201 dengan envelope sukses dan memakai pemilik dari sesi", async () => {
        const context = createCateringOrdersHttpTestApp();
        const response = await request(context.app).post("/api/v1/orders").send(validBody);

        expect(response.status).to.equal(201);
        expect(response.body.success).to.equal(true);
        expect(response.body.data).to.include({ id: "101", user_id: "1" });
        expect(context.calls).to.have.length(1);
        expect(context.calls[0]?.method).to.equal("create");
        expect(context.calls[0]?.args[1]).to.equal("1");
    });

    it("menerapkan default skema (field opsional jadi null, menu_items default [])", async () => {
        const context = createCateringOrdersHttpTestApp();
        await request(context.app)
            .post("/api/v1/orders")
            .send({
                delivery_address: "Jl. Uji No. 1",
                services: [{ service_date: "2026-12-15", meal_period: "siang", portion_count: 10 }],
            });

        const input = context.calls[0]?.args[0] as CreateCateringOrderInput;
        expect(input).to.deep.include({
            event_label: null,
            source_channel: null,
            total_amount: null,
            notes: null,
        });
        expect(input.services[0]).to.deep.include({ ready_time: null, menu_items: [] });
    });

    it("mengabaikan user_id dari body", async () => {
        const context = createCateringOrdersHttpTestApp();
        const response = await request(context.app)
            .post("/api/v1/orders")
            .send({ ...validBody, user_id: "999" });

        expect(response.status).to.equal(201);
        expect(context.calls[0]?.args[0]).not.to.have.property("user_id");
        expect(context.calls[0]?.args[1]).to.equal("1");
    });

    it("menolak body tidak valid dengan 400 sebelum memanggil use case", async () => {
        const cases = [
            { ...validBody, delivery_address: "   " },
            { ...validBody, services: [] },
            { ...validBody, total_amount: -1 },
            {
                ...validBody,
                services: [{ ...validBody.services[0], service_date: "2026-02-31" }],
            },
            {
                ...validBody,
                services: [{ ...validBody.services[0], meal_period: "subuh" }],
            },
        ];

        for (const body of cases) {
            const context = createCateringOrdersHttpTestApp();
            const response = await request(context.app).post("/api/v1/orders").send(body);

            expect(response.status, JSON.stringify(body)).to.equal(400);
            expect(response.body.error.code).to.equal("VALIDATION_ERROR");
            expect(context.calls).to.have.length(0);
        }
    });

    it("tanpa sesi mengembalikan 401 dan tidak memanggil use case", async () => {
        const calls: unknown[] = [];
        const service: CateringOrdersUseCase = {
            list: async () => {
                throw new Error("tidak boleh dipanggil");
            },
            create: async (input, ownerId) => {
                calls.push([input, ownerId]);
                throw new Error("tidak boleh dipanggil");
            },
            getById: async () => {
                throw new Error("getById tidak dipakai di test ini");
            },
            update: async () => {
                throw new Error("update tidak dipakai di test ini");
            },
            delete: async () => {
                throw new Error("delete tidak dipakai di test ini");
            },
        };
        const authService = {
            authenticate: async () => {
                throw new UnauthorizedError("INVALID_SESSION", "Sesi tidak valid");
            },
        };
        const app = createApp({
            authRouter: Router(),
            usersRouter: Router(),
            cateringOrdersRouter: createCateringOrdersRouter(new CateringOrdersController(service)),
            orderServicesRouter: Router(),
            checkDatabase: async () => undefined,
            orderGuards: {
                requireAuth: requireAuth(authService),
                requireOrderOwner: (_req, _res, next) => next(),
            },
        });

        const response = await request(app).post("/api/v1/orders").send(validBody);

        expect(response.status).to.equal(401);
        expect(response.body.error.code).to.equal("AUTHENTICATION_REQUIRED");
        expect(calls).to.have.length(0);
    });
});
