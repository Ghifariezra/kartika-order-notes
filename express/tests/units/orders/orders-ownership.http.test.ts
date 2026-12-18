import { makeOrderServiceRecord } from "@tests/helpers/order-services.fixtures.js";
import { expect } from "chai";
import { Router } from "express";
import request from "supertest";
import { createApp } from "@/app.factory.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import { OrderServicesController } from "@/controllers/order-services.controller.js";
import { UnauthorizedError } from "@/errors/http-error.js";
import { requireAuth } from "@/middlewares/require-auth.js";
import { requireOrderOwner } from "@/middlewares/require-order-owner.js";
import type { OrderOwnershipRepository } from "@/repositories/order-ownership.repository.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import { createOrderServicesRouter } from "@/routes/order-services.route.js";
import type { AuthenticatedPrincipal } from "@/services/auth.service.js";
import type { CateringOrdersUseCase } from "@/services/catering-orders.service.js";
import type { OrderServicesUseCase } from "@/services/order-services.service.js";

const TOKEN = "valid-test-token";

const principal: AuthenticatedPrincipal = {
    session_id: "1",
    user: { id: "7", full_name: "Test User", email: "test@example.test" },
    expires_at: new Date("2026-12-31T00:00:00.000Z"),
};

const authService = {
    authenticate: async (token: string) => {
        if (token !== TOKEN) {
            throw new UnauthorizedError("INVALID_SESSION", "Sesi tidak valid atau sudah berakhir");
        }
        return principal;
    },
};

function makeContext(ownedOrderIds: string[]) {
    const listCalls: Array<{ query: unknown; ownerId: string }> = [];
    const serviceCalls: string[] = [];
    const ownershipCalls: string[] = [];
    const detailCalls: Array<{ orderId: string; ownerId: string }> = [];
    const updateCalls: Array<{ orderId: string; ownerId: string }> = [];
    const deleteCalls: Array<{ orderId: string; ownerId: string }> = [];

    const ordersService: CateringOrdersUseCase = {
        list: async (query, ownerId) => {
            listCalls.push({ query, ownerId });
            return { items: [], pagination: { page: 1, limit: 20, total: 0, total_pages: 0 } };
        },
        create: async (input, ownerId) => ({
            id: "1",
            user_id: ownerId,
            event_label: input.event_label,
            source_channel: input.source_channel,
            delivery_address: input.delivery_address,
            total_amount: null,
            notes: input.notes,
            created_at: new Date("2026-12-01T00:00:00.000Z"),
            updated_at: new Date("2026-12-01T00:00:00.000Z"),
            services: [],
        }),
        getById: async (orderId, ownerId) => {
            detailCalls.push({ orderId, ownerId });
            return {
                id: orderId,
                user_id: ownerId,
                event_label: null,
                source_channel: null,
                delivery_address: "Aula Contoh",
                total_amount: null,
                notes: null,
                created_at: new Date("2026-12-01T00:00:00.000Z"),
                updated_at: new Date("2026-12-01T00:00:00.000Z"),
                services: [],
            };
        },
        update: async (orderId, _input, ownerId) => {
            updateCalls.push({ orderId, ownerId });
            return {
                id: orderId,
                user_id: ownerId,
                event_label: null,
                source_channel: null,
                delivery_address: "Aula Contoh",
                total_amount: null,
                notes: null,
                created_at: new Date("2026-12-01T00:00:00.000Z"),
                updated_at: new Date("2026-12-01T00:00:00.000Z"),
                services: [],
            };
        },
        delete: async (orderId, ownerId) => {
            deleteCalls.push({ orderId, ownerId });
        },
    };
    const servicesUseCase: OrderServicesUseCase = {
        list: async (orderId) => {
            serviceCalls.push(orderId);
            return [makeOrderServiceRecord({ order_id: orderId })];
        },
        get: async (orderId, serviceId) =>
            makeOrderServiceRecord({ id: serviceId, order_id: orderId }),
        create: async (orderId) => makeOrderServiceRecord({ order_id: orderId }),
        update: async (orderId, serviceId) =>
            makeOrderServiceRecord({ id: serviceId, order_id: orderId }),
        delete: async () => undefined,
    };
    const ownership: OrderOwnershipRepository = {
        isOwnedBy: async (orderId, userId) => {
            ownershipCalls.push(orderId);
            return userId === principal.user.id && ownedOrderIds.includes(orderId);
        },
    };

    const ownerGuard = requireOrderOwner(ownership);

    const app = createApp({
        authRouter: Router(),
        usersRouter: Router(),
        cateringOrdersRouter: createCateringOrdersRouter(
            new CateringOrdersController(ordersService),
            ownerGuard,
        ),
        orderServicesRouter: createOrderServicesRouter(
            new OrderServicesController(servicesUseCase),
        ),
        checkDatabase: async () => undefined,
        orderGuards: {
            requireAuth: requireAuth(authService),
            requireOrderOwner: ownerGuard,
        },
    });

    return { app, listCalls, serviceCalls, ownershipCalls, detailCalls, updateCalls, deleteCalls };
}

const bearer = `Bearer ${TOKEN}`;

describe("Orders ownership guards", () => {
    it("requires authentication for the order collection and its services", async () => {
        const context = makeContext(["1"]);

        const orders = await request(context.app).get("/api/v1/orders");
        const services = await request(context.app).get("/api/v1/orders/1/services");

        expect(orders.status).to.equal(401);
        expect(orders.body.error.code).to.equal("AUTHENTICATION_REQUIRED");
        expect(services.status).to.equal(401);
        expect(context.listCalls).to.have.length(0);
        expect(context.serviceCalls).to.have.length(0);
        expect(context.ownershipCalls).to.have.length(0);
    });

    it("rejects an invalid Bearer token", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app)
            .get("/api/v1/orders")
            .set("Authorization", "Bearer wrong-token");

        expect(response.status).to.equal(401);
        expect(response.body.error.code).to.equal("INVALID_SESSION");
        expect(context.listCalls).to.have.length(0);
    });

    it("lists orders scoped to the authenticated user", async () => {
        const context = makeContext([]);

        const response = await request(context.app)
            .get("/api/v1/orders")
            .set("Authorization", bearer);

        expect(response.status).to.equal(200);
        expect(context.listCalls).to.have.length(1);
        expect(context.listCalls[0]?.ownerId).to.equal("7");
    });

    it("serves services of an order owned by the caller", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app)
            .get("/api/v1/orders/1/services")
            .set("Authorization", bearer);

        expect(response.status).to.equal(200);
        expect(context.serviceCalls).to.deep.equal(["1"]);
    });

    it("returns 404 for another user's order without calling the use case", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app)
            .get("/api/v1/orders/2/services")
            .set("Authorization", bearer);

        expect(response.status).to.equal(404);
        expect(response.body.error.code).to.equal("ORDER_NOT_FOUND");
        expect(context.serviceCalls).to.have.length(0);
    });

    it("blocks writes to an order the caller does not own", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app)
            .post("/api/v1/orders/2/services")
            .set("Authorization", bearer)
            .send({ service_date: "2026-12-01", meal_period: "siang", portion_count: 10 });

        expect(response.status).to.equal(404);
        expect(response.body.error.code).to.equal("ORDER_NOT_FOUND");
    });

    it("serves the detail of an order owned by the caller", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app)
            .get("/api/v1/orders/1")
            .set("Authorization", bearer);

        expect(response.status).to.equal(200);
        expect(response.body.data.id).to.equal("1");
        expect(context.detailCalls).to.deep.equal([{ orderId: "1", ownerId: "7" }]);
    });

    it("returns 404 for another user's order detail without calling the use case", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app)
            .get("/api/v1/orders/2")
            .set("Authorization", bearer);

        expect(response.status).to.equal(404);
        expect(response.body.error.code).to.equal("ORDER_NOT_FOUND");
        expect(context.detailCalls).to.have.length(0);
    });

    it("requires authentication for the order detail", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app).get("/api/v1/orders/1");

        expect(response.status).to.equal(401);
        expect(context.ownershipCalls).to.have.length(0);
        expect(context.detailCalls).to.have.length(0);
    });

    it("allows PATCH and DELETE on an order owned by the caller and blocks non-owners with 404", async () => {
        const context = makeContext(["1"]);

        const okPatch = await request(context.app)
            .patch("/api/v1/orders/1")
            .set("Authorization", bearer)
            .send({ event_label: "Rapat Baru" });
        const forbiddenPatch = await request(context.app)
            .patch("/api/v1/orders/2")
            .set("Authorization", bearer)
            .send({ event_label: "Rapat Baru" });

        const okDelete = await request(context.app)
            .delete("/api/v1/orders/1")
            .set("Authorization", bearer);
        const forbiddenDelete = await request(context.app)
            .delete("/api/v1/orders/2")
            .set("Authorization", bearer);

        expect(okPatch.status).to.equal(200);
        expect(okDelete.status).to.equal(200);
        expect(forbiddenPatch.status).to.equal(404);
        expect(forbiddenPatch.body.error.code).to.equal("ORDER_NOT_FOUND");
        expect(forbiddenDelete.status).to.equal(404);
        expect(forbiddenDelete.body.error.code).to.equal("ORDER_NOT_FOUND");
        expect(context.updateCalls).to.deep.equal([{ orderId: "1", ownerId: "7" }]);
        expect(context.deleteCalls).to.deep.equal([{ orderId: "1", ownerId: "7" }]);
    });

    it("rejects a malformed order detail ID before the ownership lookup", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app)
            .get("/api/v1/orders/abc")
            .set("Authorization", bearer);

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(context.ownershipCalls).to.have.length(0);
    });

    it("rejects a malformed order ID before the ownership lookup", async () => {
        const context = makeContext(["1"]);

        const response = await request(context.app)
            .get("/api/v1/orders/abc/services")
            .set("Authorization", bearer);

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(context.ownershipCalls).to.have.length(0);
    });

    it("stays available in production for authenticated callers", async () => {
        const previousNodeEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "production";

        try {
            const context = makeContext(["1"]);

            const anonymous = await request(context.app).get("/api/v1/orders");
            const authenticated = await request(context.app)
                .get("/api/v1/orders")
                .set("Authorization", bearer);

            expect(anonymous.status).to.equal(401);
            expect(authenticated.status).to.equal(200);
        } finally {
            if (previousNodeEnv === undefined) {
                delete process.env.NODE_ENV;
            } else {
                process.env.NODE_ENV = previousNodeEnv;
            }
        }
    });
});
