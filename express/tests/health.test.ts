import { expect } from "chai";
import request from "supertest";
import { app } from "@/app.js";

describe("GET /api/v1/health", () => {
    it("mengembalikan status ok", async () => {
        const res = await request(app).get("/api/v1/health");
        expect(res.status).to.equal(200);
        expect(res.body).to.deep.equal({ success: true, data: { status: "ok" } });
    });

    it("database terhubung", async () => {
        const res = await request(app).get("/api/v1/health/db");
        expect(res.status).to.equal(200);
        expect(res.body.data.database).to.equal("ok");
    });
});
