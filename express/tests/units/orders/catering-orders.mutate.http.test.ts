import { createCateringOrdersHttpTestApp } from "@tests/helpers/catering-orders-http-app.js";
import { expect } from "chai";
import request from "supertest";
import { NotFoundError } from "@/errors/http-error.js";

describe("PATCH / DELETE /api/v1/orders/:orderId (HTTP)", () => {
    it("PATCH memperbarui field header sebagian dan mengembalikan 200", async () => {
        const { app, calls } = createCateringOrdersHttpTestApp();

        const response = await request(app).patch("/api/v1/orders/1").send({
            event_label: "Seminar Terbaru",
            total_amount: 1_850_000,
        });

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
        expect(response.body.data.event_label).to.equal("Seminar Terbaru");
        expect(response.body.data.total_amount).to.equal("1850000");
        expect(calls).to.deep.equal([
            {
                method: "update",
                args: ["1", { event_label: "Seminar Terbaru", total_amount: 1_850_000 }, "1"],
            },
        ]);
    });

    it("PATCH mengizinkan mengosongkan kolom nullable dengan null", async () => {
        const { app, calls } = createCateringOrdersHttpTestApp();

        const response = await request(app).patch("/api/v1/orders/1").send({
            event_label: null,
            source_channel: null,
            total_amount: null,
            notes: null,
        });

        expect(response.status).to.equal(200);
        expect(response.body.data.event_label).to.equal(null);
        expect(response.body.data.source_channel).to.equal(null);
        expect(response.body.data.total_amount).to.equal(null);
        expect(response.body.data.notes).to.equal(null);
        expect(calls[0]?.method).to.equal("update");
    });

    it("PATCH menolak payload kosong {} dengan 400 VALIDATION_ERROR", async () => {
        const { app, calls } = createCateringOrdersHttpTestApp();

        const response = await request(app).patch("/api/v1/orders/1").send({});

        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(calls).to.have.length(0);
    });

    it("PATCH mengembalikan 404 ORDER_NOT_FOUND bila pesanan tidak ditemukan", async () => {
        const { app } = createCateringOrdersHttpTestApp({
            update: async () => {
                throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
            },
        });

        const response = await request(app)
            .patch("/api/v1/orders/999")
            .send({ delivery_address: "Jl. Baru No. 2" });

        expect(response.status).to.equal(404);
        expect(response.body.error.code).to.equal("ORDER_NOT_FOUND");
    });

    it("DELETE mengembalikan 200 { id, deleted: true }", async () => {
        const { app, calls } = createCateringOrdersHttpTestApp();

        const response = await request(app).delete("/api/v1/orders/1");

        expect(response.status).to.equal(200);
        expect(response.body).to.deep.equal({
            success: true,
            data: { id: "1", deleted: true },
        });
        expect(calls).to.deep.equal([{ method: "delete", args: ["1", "1"] }]);
    });

    it("DELETE mengembalikan 404 ORDER_NOT_FOUND bila pesanan tidak ada", async () => {
        const { app } = createCateringOrdersHttpTestApp({
            delete: async () => {
                throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
            },
        });

        const response = await request(app).delete("/api/v1/orders/999");

        expect(response.status).to.equal(404);
        expect(response.body.error.code).to.equal("ORDER_NOT_FOUND");
    });

    for (const invalidId of ["abc", "0", "-1", "9223372036854775808"]) {
        it(`menolak id ${invalidId} untuk PATCH dan DELETE dengan 400`, async () => {
            const { app, calls } = createCateringOrdersHttpTestApp();

            const patchResponse = await request(app)
                .patch(`/api/v1/orders/${invalidId}`)
                .send({ event_label: "Valid" });
            const deleteResponse = await request(app).delete(`/api/v1/orders/${invalidId}`);

            expect(patchResponse.status).to.equal(400);
            expect(patchResponse.body.error.code).to.equal("VALIDATION_ERROR");
            expect(deleteResponse.status).to.equal(400);
            expect(deleteResponse.body.error.code).to.equal("VALIDATION_ERROR");
            expect(calls).to.have.length(0);
        });
    }
});
