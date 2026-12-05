import { expect } from "chai";
import express from "express";
import request from "supertest";
import { createRateLimiter } from "@/middlewares/rate-limit.js";

function makeApp(limit: number, skipSuccessfulRequests = false) {
    const app = express();
    app.use(createRateLimiter({ windowMs: 60_000, limit, skipSuccessfulRequests }));
    app.get("/ok", (_request, response) => {
        response.json({ ok: true });
    });
    app.get("/fail", (_request, response) => {
        response.status(401).json({ ok: false });
    });
    return app;
}

describe("rate limiter middleware", () => {
    it("mengembalikan 429 dengan format error API setelah melewati batas", async () => {
        const app = makeApp(2);

        await request(app).get("/ok").expect(200);
        await request(app).get("/ok").expect(200);
        const response = await request(app).get("/ok");

        expect(response.status).to.equal(429);
        expect(response.body.success).to.equal(false);
        expect(response.body.error.code).to.equal("RATE_LIMITED");
    });

    it("mengirim header RateLimit standar", async () => {
        const response = await request(makeApp(5)).get("/ok");

        expect(response.headers).to.have.property("ratelimit");
        expect(response.headers).not.to.have.property("x-ratelimit-limit");
    });

    it("tidak menghitung request sukses bila skipSuccessfulRequests aktif", async () => {
        const app = makeApp(2, true);

        for (let i = 0; i < 5; i += 1) await request(app).get("/ok").expect(200);

        await request(app).get("/fail").expect(401);
        await request(app).get("/fail").expect(401);
        await request(app).get("/fail").expect(429);
    });
});
