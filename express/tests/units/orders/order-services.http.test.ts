import { makeOrderServiceRecord } from "@tests/helpers/order-services.fixtures.js";
import { createOrderServicesHttpTestApp } from "@tests/helpers/order-services-http-app.js";
import { expect } from "chai";
import request from "supertest";
import { NotFoundError } from "@/errors/http-error.js";

describe("Order Services HTTP API", () => {
    it("disables Order Services routes outside test mode until authentication is implemented", async () => {
        const previousNodeEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "production";

        try {
            const context = createOrderServicesHttpTestApp();
            const response = await request(context.app).get("/api/v1/orders/1/services");

            expect(response.status).to.equal(403);
            expect(response.body.success).to.equal(false);
            expect(response.body.error.code).to.equal("ORDER_SERVICES_DISABLED");
            expect(context.calls).to.have.length(0);
        } finally {
            if (previousNodeEnv === undefined) {
                delete process.env.NODE_ENV;
            } else {
                process.env.NODE_ENV = previousNodeEnv;
            }
        }
    });

    it("GET collection returns 200 and delegates the parent ID", async () => {
        const context = createOrderServicesHttpTestApp();

        const response = await request(context.app).get("/api/v1/orders/1/services");

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
        expect(response.body.data).to.have.length(1);
        expect(response.body.data[0].id).to.equal("10");
        expect(context.calls).to.deep.equal([{ method: "list", args: ["1"] }]);
    });

    it("GET resource returns 200 and delegates both IDs", async () => {
        const context = createOrderServicesHttpTestApp();

        const response = await request(context.app).get("/api/v1/orders/1/services/10");

        expect(response.status).to.equal(200);
        expect(response.body.data).to.include({ id: "10", order_id: "1" });
        expect(context.calls).to.deep.equal([{ method: "get", args: ["1", "10"] }]);
    });

    it("POST creates a service and passes schema defaults to the use case", async () => {
        const context = createOrderServicesHttpTestApp();
        const response = await request(context.app)
            .post("/api/v1/orders/1/services")
            .send({ service_date: "2026-12-01", meal_period: "siang", portion_count: 40 });

        expect(response.status).to.equal(201);
        expect(response.body.success).to.equal(true);
        expect(context.calls).to.have.length(1);
        expect(context.calls[0]?.method).to.equal("create");
        expect(context.calls[0]?.args[0]).to.equal("1");
        expect(context.calls[0]?.args[1]).to.deep.equal({
            service_date: "2026-12-01",
            meal_period: "siang",
            portion_count: 40,
            ready_time: null,
            serving_style: null,
            package_name: null,
            unit_price: null,
            service_amount: null,
            notes: null,
            menu_items: [],
        });
    });

    it("PATCH passes only provided fields and supports an explicit empty menu replacement", async () => {
        const context = createOrderServicesHttpTestApp();
        const response = await request(context.app)
            .patch("/api/v1/orders/1/services/10")
            .send({ portion_count: 75, menu_items: [] });

        expect(response.status).to.equal(200);
        expect(context.calls).to.deep.equal([
            { method: "update", args: ["1", "10", { portion_count: 75, menu_items: [] }] },
        ]);
    });

    it("DELETE returns the documented deletion result", async () => {
        const context = createOrderServicesHttpTestApp();

        const response = await request(context.app).delete("/api/v1/orders/1/services/10");

        expect(response.status).to.equal(200);
        expect(response.body).to.deep.equal({
            success: true,
            data: { id: "10", deleted: true },
        });
        expect(context.calls).to.deep.equal([{ method: "delete", args: ["1", "10"] }]);
    });

    it("rejects invalid bigint route parameters before calling the use case", async () => {
        const context = createOrderServicesHttpTestApp();

        const response = await request(context.app).get("/api/v1/orders/01/services/10");

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(response.body.error.details[0].field).to.equal("orderId");
        expect(context.calls).to.have.length(0);
    });

    it("rejects invalid serviceId route parameters before calling the use case", async () => {
        const context = createOrderServicesHttpTestApp();

        const response = await request(context.app).get("/api/v1/orders/1/services/0");

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(response.body.error.details[0].field).to.equal("serviceId");
        expect(context.calls).to.have.length(0);
    });

    it("rejects invalid create payload values before calling the use case", async () => {
        const context = createOrderServicesHttpTestApp();
        const response = await request(context.app)
            .post("/api/v1/orders/1/services")
            .send({ service_date: "2026-12-01", meal_period: "siang", portion_count: 0 });

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(
            response.body.error.details.some(
                (detail: { field: string }) => detail.field === "portion_count",
            ),
        ).to.equal(true);
        expect(context.calls).to.have.length(0);
    });

    it("rejects an empty PATCH payload", async () => {
        const context = createOrderServicesHttpTestApp();
        const response = await request(context.app).patch("/api/v1/orders/1/services/10").send({});

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(context.calls).to.have.length(0);
    });

    it("maps missing parent and child resources to their stable 404 error codes", async () => {
        const parentMissing = createOrderServicesHttpTestApp({
            list: async () => {
                throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
            },
        });
        const parentResponse = await request(parentMissing.app).get("/api/v1/orders/999/services");
        expect(parentResponse.status).to.equal(404);
        expect(parentResponse.body.error.code).to.equal("ORDER_NOT_FOUND");

        const childMissing = createOrderServicesHttpTestApp({
            get: async () => {
                throw new NotFoundError(
                    "ORDER_SERVICE_NOT_FOUND",
                    "Jadwal pesanan tidak ditemukan",
                );
            },
        });
        const childResponse = await request(childMissing.app).get("/api/v1/orders/1/services/999");
        expect(childResponse.status).to.equal(404);
        expect(childResponse.body.error.code).to.equal("ORDER_SERVICE_NOT_FOUND");
    });

    const databaseErrorCases = [
        { code: "23502", status: 400 },
        { code: "23503", status: 400 },
        { code: "23505", status: 409 },
        { code: "23514", status: 400 },
        { code: "22P02", status: 400 },
        { code: "22001", status: 400 },
    ];

    for (const { code, status } of databaseErrorCases) {
        it(`maps PostgreSQL ${code} to HTTP ${status} without leaking database details`, async () => {
            const context = createOrderServicesHttpTestApp({
                create: async () => {
                    throw Object.assign(new Error("sensitive database detail"), { code });
                },
            });
            const response = await request(context.app)
                .post("/api/v1/orders/1/services")
                .send({ service_date: "2026-12-01", meal_period: "siang", portion_count: 1 });

            expect(response.status).to.equal(status);
            expect(response.body.error.code).to.equal("DATABASE_CONSTRAINT_ERROR");
            expect(JSON.stringify(response.body)).not.to.include("sensitive database detail");
        });
    }

    it("maps malformed JSON to INVALID_JSON", async () => {
        const context = createOrderServicesHttpTestApp();
        const response = await request(context.app)
            .post("/api/v1/orders/1/services")
            .set("Content-Type", "application/json")
            .send("{");

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("INVALID_JSON");
        expect(context.calls).to.have.length(0);
    });

    it("supports isolated use-case overrides for individual HTTP scenarios", async () => {
        const context = createOrderServicesHttpTestApp({
            get: async () => makeOrderServiceRecord({ id: "99" }),
        });
        const response = await request(context.app).get("/api/v1/orders/1/services/99");

        expect(response.status).to.equal(200);
        expect(response.body.data.id).to.equal("99");
    });
});
