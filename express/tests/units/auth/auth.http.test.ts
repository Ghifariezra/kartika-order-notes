import { createAuthHttpTestApp } from "@tests/helpers/auth-http-app.js";
import { expect } from "chai";
import request from "supertest";

function getSetCookieHeaders(value: unknown): string[] {
    if (typeof value === "string") return [value];
    if (!Array.isArray(value)) return [];

    return value.filter((header): header is string => typeof header === "string");
}

describe("Auth HTTP API", () => {
    it("POST signup creates an account and sets a signed HttpOnly cookie session", async () => {
        const context = createAuthHttpTestApp();
        const response = await request(context.app).post("/api/v1/auth/signup").send({
            full_name: "  Test User ",
            email: " TEST@Example.Test ",
            password: "correct horse battery staple",
        });

        expect(response.status).to.equal(201);
        expect(response.body.success).to.equal(true);
        expect(response.body.data).to.include({
            token_type: "Bearer",
            session_type: "cookie",
        });
        expect(response.body.data).not.to.have.property("access_token");
        const setCookies = getSetCookieHeaders(response.headers["set-cookie"]);
        expect(
            setCookies?.some(
                (cookie) => cookie.includes("kartika_session=") && /httponly/i.test(cookie),
            ),
        ).to.equal(true);
        expect(response.body.data.user).to.deep.equal({
            id: "1",
            full_name: "Test User",
            email: "test@example.test",
        });
        expect(response.body.data).not.to.have.property("password_hash");
        expect(context.calls).to.deep.equal([
            {
                method: "signUp",
                args: [
                    {
                        full_name: "Test User",
                        email: "test@example.test",
                        password: "correct horse battery staple",
                    },
                ],
            },
        ]);
    });

    it("POST signin verifies existing credentials through the signIn use case", async () => {
        const context = createAuthHttpTestApp();
        const response = await request(context.app).post("/api/v1/auth/signin").send({
            email: " USER@example.test ",
            password: "correct horse battery staple",
        });

        expect(response.status).to.equal(200);
        expect(response.body.data.token_type).to.equal("Bearer");
        expect(response.body.data.session_type).to.equal("cookie");
        expect(response.body.data).not.to.have.property("access_token");
        expect(context.calls).to.deep.equal([
            {
                method: "signIn",
                args: [{ email: "user@example.test", password: "correct horse battery staple" }],
            },
        ]);
    });

    it("POST login is an alias for the sign-in flow", async () => {
        const context = createAuthHttpTestApp();
        const response = await request(context.app).post("/api/v1/auth/login").send({
            email: "user@example.test",
            password: "correct horse battery staple",
        });

        expect(response.status).to.equal(200);
        expect(context.calls[0]?.method).to.equal("signIn");
    });

    it("GET me returns the authenticated user and rejects missing credentials", async () => {
        const context = createAuthHttpTestApp();

        const missing = await request(context.app).get("/api/v1/auth/me");

        expect(missing.status).to.equal(401);
        expect(missing.body.error.code).to.equal("AUTHENTICATION_REQUIRED");

        const response = await request(context.app)
            .get("/api/v1/auth/me")
            .set("Authorization", "Bearer valid-test-token");

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
        expect(response.body.data).to.include({
            token_type: "Bearer",
            session_type: "bearer",
        });

        expect(response.body.data.user).to.deep.equal({
            id: "1",
            full_name: "Test User",
            email: "test@example.test",
        });

        expect(response.body.data).not.to.have.property("access_token");
        expect(response.body.data).not.to.have.property("session_id");
        expect(response.body.data.user).not.to.have.property("password_hash");

        expect(context.calls).to.deep.equal([
            { method: "authenticate", args: ["valid-test-token"] },
        ]);
    });

    it("GET me restores the authenticated user from the signed cookie", async () => {
        const context = createAuthHttpTestApp();
        const agent = request.agent(context.app);

        const signin = await agent.post("/api/v1/auth/signin").send({
            email: "user@example.test",
            password: "correct horse battery staple",
        });

        expect(signin.status).to.equal(200);

        const response = await agent.get("/api/v1/auth/me");

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
        expect(response.body.data).to.include({
            token_type: "Bearer",
            session_type: "cookie",
        });

        expect(response.body.data.user).to.deep.equal({
            id: "1",
            full_name: "Test User",
            email: "test@example.test",
        });

        expect(context.calls).to.deep.equal([
            {
                method: "signIn",
                args: [
                    {
                        email: "user@example.test",
                        password: "correct horse battery staple",
                    },
                ],
            },
            { method: "authenticate", args: ["valid-test-token"] },
        ]);
    });

    it("rejects invalid signup and signin payloads before calling the use case", async () => {
        const context = createAuthHttpTestApp();
        const signup = await request(context.app).post("/api/v1/auth/signup").send({
            full_name: "Test",
            email: "invalid",
            password: "short",
        });
        const signin = await request(context.app).post("/api/v1/auth/signin").send({
            email: "user@example.test",
            password: "short",
        });

        expect(signup.status).to.equal(400);
        expect(signin.status).to.equal(400);
        expect(signup.body.error.code).to.equal("VALIDATION_ERROR");
        expect(signin.body.error.code).to.equal("VALIDATION_ERROR");
        expect(context.calls).to.have.length(0);
    });

    it("requires a valid Bearer session to log out", async () => {
        const context = createAuthHttpTestApp();
        const missing = await request(context.app).post("/api/v1/auth/logout");
        const valid = await request(context.app)
            .post("/api/v1/auth/logout")
            .set("Authorization", "Bearer valid-test-token");

        expect(missing.status).to.equal(401);
        expect(missing.body.error.code).to.equal("AUTHENTICATION_REQUIRED");
        expect(valid.status).to.equal(200);
        expect(valid.body.data).to.deep.equal({ logged_out: true });
        expect(context.calls).to.deep.equal([
            { method: "authenticate", args: ["valid-test-token"] },
            { method: "logout", args: ["10"] },
        ]);
    });

    it("accepts the signed cookie for logout and clears it after revocation", async () => {
        const context = createAuthHttpTestApp();
        const agent = request.agent(context.app);
        const origin = process.env.CORS_ORIGINS?.split(",")[0]?.trim();

        const signin = await agent.post("/api/v1/auth/signin").send({
            email: "user@example.test",
            password: "correct horse battery staple",
        });
        const logout = await agent
            .post("/api/v1/auth/logout")
            .set("Origin", origin ?? "http://localhost");

        expect(signin.status).to.equal(200);
        expect(logout.status).to.equal(200);
        expect(context.calls).to.deep.equal([
            {
                method: "signIn",
                args: [{ email: "user@example.test", password: "correct horse battery staple" }],
            },
            { method: "authenticate", args: ["valid-test-token"] },
            { method: "logout", args: ["10"] },
        ]);
        const clearedCookies = getSetCookieHeaders(logout.headers["set-cookie"]);
        expect(clearedCookies?.some((cookie) => cookie.includes("kartika_session="))).to.equal(
            true,
        );
    });

    it("keeps auth endpoints available outside test mode", async () => {
        const previousNodeEnv = process.env.NODE_ENV;
        const previousJwtSecret = process.env.AUTH_JWT_SECRET;
        const previousCookieKeys = process.env.COOKIE_SESSION_KEYS;
        process.env.NODE_ENV = "production";
        process.env.AUTH_JWT_SECRET = "test-production-jwt-secret-at-least-32-chars";
        process.env.COOKIE_SESSION_KEYS = "test-production-cookie-session-key-at-least-32-chars";

        try {
            const context = createAuthHttpTestApp();
            const response = await request(context.app).post("/api/v1/auth/login").send({
                email: "user@example.test",
                password: "correct horse battery staple",
            });

            expect(response.status).to.equal(200);
        } finally {
            if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
            else process.env.NODE_ENV = previousNodeEnv;
            if (previousJwtSecret === undefined) delete process.env.AUTH_JWT_SECRET;
            else process.env.AUTH_JWT_SECRET = previousJwtSecret;
            if (previousCookieKeys === undefined) delete process.env.COOKIE_SESSION_KEYS;
            else process.env.COOKIE_SESSION_KEYS = previousCookieKeys;
        }
    });

    it("rejects an auth request from an untrusted Origin", async () => {
        const context = createAuthHttpTestApp();
        const response = await request(context.app)
            .post("/api/v1/auth/signin")
            .set("Origin", "https://attacker.example")
            .send({ email: "user@example.test", password: "correct horse battery staple" });

        expect(response.status).to.equal(403);
        expect(response.body.error.code).to.equal("UNTRUSTED_ORIGIN");
        expect(context.calls).to.have.length(0);
    });
});
