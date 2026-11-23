import { createCateringOrdersHttpTestApp } from "@tests/helpers/catering-orders-http-app.js";
import { expect } from "chai";
import request from "supertest";

describe("Catering Orders HTTP API", () => {
    it("GET collection applies pagination defaults and returns nested-order envelope", async () => {
        const context = createCateringOrdersHttpTestApp();
        const response = await request(context.app).get("/api/v1/orders");

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
        expect(response.body.data.items).to.have.length(1);
        expect(response.body.data.items[0]).to.include({
            id: "1",
            event_label: "Workshop",
            delivery_address: "Aula Contoh",
        });
        expect(response.body.data.items[0]).to.have.property("user_id", null);
        expect(response.body.data.pagination).to.deep.equal({
            page: 1,
            limit: 20,
            total: 1,
            total_pages: 1,
        });
        expect(context.calls).to.deep.equal([
            {
                method: "list",
                args: [{ page: 1, limit: 20 }],
            },
        ]);
    });

    it("passes supported search, channel, date, and pagination filters to the use case", async () => {
        const context = createCateringOrdersHttpTestApp();
        const response = await request(context.app).get(
            "/api/v1/orders?q=Ayam&source_channel=whatsapp&date_from=2026-12-01&date_to=2026-12-31&page=2&limit=10",
        );

        expect(response.status).to.equal(200);
        expect(context.calls[0]?.args[0]).to.deep.equal({
            q: "Ayam",
            source_channel: "whatsapp",
            date_from: "2026-12-01",
            date_to: "2026-12-31",
            page: 2,
            limit: 10,
        });
    });

    it("rejects invalid filters before calling the use case", async () => {
        const context = createCateringOrdersHttpTestApp();
        const response = await request(context.app).get("/api/v1/orders?limit=101");

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(response.body.error.details[0].field).to.equal("limit");
        expect(context.calls).to.have.length(0);
    });

    it("keeps the order collection disabled outside the isolated test environment", async () => {
        const previousNodeEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "production";

        try {
            const context = createCateringOrdersHttpTestApp();
            const response = await request(context.app).get("/api/v1/orders");

            expect(response.status).to.equal(403);
            expect(response.body.error.code).to.equal("ORDERS_READ_DISABLED");
            expect(context.calls).to.have.length(0);
        } finally {
            if (previousNodeEnv === undefined) {
                delete process.env.NODE_ENV;
            } else {
                process.env.NODE_ENV = previousNodeEnv;
            }
        }
    });
});
