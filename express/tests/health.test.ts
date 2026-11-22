import { expect } from "chai";
import request from "supertest";
import { app } from "@/app.js";

describe("GET /api/v1/health", () => {
    it("mengembalikan status ok", async () => {
        const res = await request(app).get("/api/v1/health");
        expect(res.status).to.equal(200);
        expect(res.body).to.deep.equal({ success: true, data: { status: "ok" } });
    });

    it("sets Helmet security headers on API responses", async () => {
        const res = await request(app).get("/api/v1/health");

        expect(res.headers["x-content-type-options"]).to.equal("nosniff");
        expect(res.headers["x-frame-options"]).to.equal("SAMEORIGIN");
        expect(res.headers["x-powered-by"]).to.equal(undefined);
        expect(res.headers["content-security-policy"]).to.be.a("string");
    });

    it("database terhubung", async () => {
        const res = await request(app).get("/api/v1/health/db");
        expect(res.status).to.equal(200);
        expect(res.body.data.database).to.equal("ok");
    });
});
