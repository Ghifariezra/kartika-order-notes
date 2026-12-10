import { createCateringOrdersHttpTestApp } from "@tests/helpers/catering-orders-http-app.js";
import { expect } from "chai";
import request from "supertest";
import { NotFoundError } from "@/errors/http-error.js";

describe("GET /api/v1/orders/:orderId (HTTP)", () => {
    it("mengembalikan 200 dengan envelope sukses dan memakai pemilik dari sesi", async () => {
        const { app, calls } = createCateringOrdersHttpTestApp();

        const response = await request(app).get("/api/v1/orders/1");

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
        expect(response.body.data.id).to.equal("1");
        expect(calls).to.deep.equal([{ method: "getById", args: ["1", "1"] }]);
    });

    it("mengembalikan 404 ORDER_NOT_FOUND bila use case tidak menemukan pesanan", async () => {
        const { app } = createCateringOrdersHttpTestApp({
            getById: async () => {
                throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
            },
        });

        const response = await request(app).get("/api/v1/orders/999");

        expect(response.status).to.equal(404);
        expect(response.body.success).to.equal(false);
        expect(response.body.error.code).to.equal("ORDER_NOT_FOUND");
    });

    for (const invalidId of ["abc", "0", "-1", "9223372036854775808"]) {
        it(`menolak id ${invalidId} dengan 400 sebelum memanggil use case`, async () => {
            const { app, calls } = createCateringOrdersHttpTestApp();

            const response = await request(app).get(`/api/v1/orders/${invalidId}`);

            expect(response.status).to.equal(400);
            expect(response.body.error.code).to.equal("VALIDATION_ERROR");
            expect(calls).to.have.length(0);
        });
    }
});
