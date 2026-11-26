import { createUsersHttpTestApp } from "@tests/helpers/users-http-app.js";
import { expect } from "chai";
import request from "supertest";
import { ConflictError, NotFoundError } from "@/errors/http-error.js";

describe("Users HTTP API", () => {
    it("keeps user routes disabled outside the isolated test environment", async () => {
        const previousNodeEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "production";

        try {
            const context = createUsersHttpTestApp();
            const response = await request(context.app).get("/api/v1/users");
            expect(response.status).to.equal(403);
            expect(response.body.error.code).to.equal("USERS_API_DISABLED");
            expect(context.calls).to.have.length(0);
        } finally {
            if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
            else process.env.NODE_ENV = previousNodeEnv;
        }
    });

    it("opens user routes with ENABLE_OPEN_API=true outside production", async () => {
        const previousNodeEnv = process.env.NODE_ENV;
        const previousFlag = process.env.ENABLE_OPEN_API;
        process.env.NODE_ENV = "development";
        process.env.ENABLE_OPEN_API = "true";

        try {
            const context = createUsersHttpTestApp();
            const response = await request(context.app).get("/api/v1/users");
            expect(response.status).to.equal(200);
            expect(context.calls).to.have.length(1);
        } finally {
            if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
            else process.env.NODE_ENV = previousNodeEnv;
            if (previousFlag === undefined) delete process.env.ENABLE_OPEN_API;
            else process.env.ENABLE_OPEN_API = previousFlag;
        }
    });

    it("keeps user routes disabled in production even when ENABLE_OPEN_API=true", async () => {
        const previousNodeEnv = process.env.NODE_ENV;
        const previousFlag = process.env.ENABLE_OPEN_API;
        process.env.NODE_ENV = "production";
        process.env.ENABLE_OPEN_API = "true";

        try {
            const context = createUsersHttpTestApp();
            const response = await request(context.app).get("/api/v1/users");
            expect(response.status).to.equal(403);
            expect(response.body.error.code).to.equal("USERS_API_DISABLED");
            expect(context.calls).to.have.length(0);
        } finally {
            if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
            else process.env.NODE_ENV = previousNodeEnv;
            if (previousFlag === undefined) delete process.env.ENABLE_OPEN_API;
            else process.env.ENABLE_OPEN_API = previousFlag;
        }
    });

    it("GET collection applies query normalization and pagination", async () => {
        const context = createUsersHttpTestApp();
        const response = await request(context.app).get(
            "/api/v1/users?q=%20Ghifari%20&is_active=false&page=2&limit=5",
        );

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
        expect(context.calls).to.deep.equal([
            { method: "list", args: [{ q: "Ghifari", is_active: false, page: 2, limit: 5 }] },
        ]);
    });

    it("rejects invalid query parameters before calling the use case", async () => {
        const context = createUsersHttpTestApp();
        const response = await request(context.app).get("/api/v1/users?limit=101");
        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(context.calls).to.have.length(0);
    });

    it("POST creates a user and never returns password or password_hash", async () => {
        const context = createUsersHttpTestApp();
        const response = await request(context.app).post("/api/v1/users").send({
            full_name: "  Test User ",
            email: " TEST@Example.Test ",
            password: "correct horse battery staple",
        });

        expect(response.status).to.equal(201);
        expect(response.body.success).to.equal(true);
        expect(response.body.data).not.to.have.property("password");
        expect(response.body.data).not.to.have.property("password_hash");
        expect(context.calls[0]).to.deep.equal({
            method: "create",
            args: [
                {
                    full_name: "Test User",
                    email: "test@example.test",
                    password: "correct horse battery staple",
                },
            ],
        });
    });

    it("rejects invalid create payloads before calling the use case", async () => {
        const context = createUsersHttpTestApp();
        const response = await request(context.app).post("/api/v1/users").send({
            full_name: "Test",
            email: "invalid",
            password: "short",
        });
        expect(response.status).to.equal(400);
        expect(response.body.error.code).to.equal("VALIDATION_ERROR");
        expect(context.calls).to.have.length(0);
    });

    it("GET resource validates the ID and delegates to the use case", async () => {
        const context = createUsersHttpTestApp();
        const response = await request(context.app).get("/api/v1/users/1");
        expect(response.status).to.equal(200);
        expect(response.body.data).to.include({ id: "1", email: "ghifariezra@example.test" });
        expect(context.calls).to.deep.equal([{ method: "get", args: ["1"] }]);
    });

    it("PATCH passes only validated fields and never exposes password hashes", async () => {
        const context = createUsersHttpTestApp();
        const response = await request(context.app)
            .patch("/api/v1/users/1")
            .send({ full_name: "Updated Name", is_active: false });

        expect(response.status).to.equal(200);
        expect(response.body.data).not.to.have.property("password_hash");
        expect(context.calls).to.deep.equal([
            { method: "update", args: ["1", { full_name: "Updated Name", is_active: false }] },
        ]);
    });

    it("rejects invalid IDs and empty PATCH payloads", async () => {
        const context = createUsersHttpTestApp();
        const invalidId = await request(context.app).get("/api/v1/users/01");
        const emptyPatch = await request(context.app).patch("/api/v1/users/1").send({});
        expect(invalidId.status).to.equal(400);
        expect(emptyPatch.status).to.equal(400);
        expect(context.calls).to.have.length(0);
    });

    it("maps duplicate email conflicts to HTTP 409", async () => {
        const context = createUsersHttpTestApp({
            create: async () => {
                throw new ConflictError("USER_EMAIL_EXISTS", "Email sudah digunakan");
            },
        });
        const response = await request(context.app).post("/api/v1/users").send({
            full_name: "Test User",
            email: "test@example.test",
            password: "correct horse battery staple",
        });
        expect(response.status).to.equal(409);
        expect(response.body.error.code).to.equal("USER_EMAIL_EXISTS");
    });

    it("DELETE deactivates rather than physically deleting the user", async () => {
        const context = createUsersHttpTestApp();
        const response = await request(context.app).delete("/api/v1/users/1");
        expect(response.status).to.equal(200);
        expect(response.body).to.deep.equal({
            success: true,
            data: { id: "1", is_active: false, deactivated: true },
        });
        expect(context.calls).to.deep.equal([{ method: "deactivate", args: ["1"] }]);
    });

    it("maps missing users to the standard 404 response", async () => {
        const context = createUsersHttpTestApp({
            get: async () => {
                throw new NotFoundError("USER_NOT_FOUND", "Pengguna tidak ditemukan");
            },
        });
        const response = await request(context.app).get("/api/v1/users/999");
        expect(response.status).to.equal(404);
        expect(response.body.error.code).to.equal("USER_NOT_FOUND");
    });
});
