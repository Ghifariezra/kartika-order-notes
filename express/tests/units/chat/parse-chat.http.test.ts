import { expect } from "chai";
import type { RequestHandler } from "express";
import { Router } from "express";
import request from "supertest";
import { createApp } from "@/app.factory.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import { ParseChatController } from "@/controllers/parse-chat.controller.js";
import {
    ServiceUnavailableError,
    TooManyRequestsError,
    UnauthorizedError,
} from "@/errors/http-error.js";
import { requireAuth } from "@/middlewares/require-auth.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import type {
    ParseChatRequest,
    ParseChatResult,
} from "@/schemas/services/chat/parse-chat.schema.js";
import type { CateringOrdersUseCase } from "@/services/catering-orders.service.js";
import type { ParseChatUseCase } from "@/services/parse-chat.service.js";

const sampleParseResult: ParseChatResult = {
    outcome: "parsed",
    uncertain_fields: ["delivery_address"],
    warnings: ["Alamat pengiriman belum disebutkan."],
    draft: {
        event_label: "Rapat Kerja",
        source_channel: "whatsapp",
        delivery_address: null,
        total_amount: null,
        notes: null,
        services: [
            {
                service_date: "2026-12-20",
                meal_period: "siang",
                ready_time: "12:00",
                portion_count: 50,
                serving_style: "nasi_kotak",
                package_name: null,
                unit_price: null,
                service_amount: null,
                notes: null,
                menu_items: [],
            },
        ],
    },
};

function makeParseChatHttpApp(
    options: {
        parseFn?: (input: ParseChatRequest) => Promise<ParseChatResult>;
        authenticated?: boolean;
    } = {},
) {
    const parseCalls: ParseChatRequest[] = [];
    const getByIdCalls: string[] = [];

    const ordersService: CateringOrdersUseCase = {
        list: async () => {
            throw new Error("list tidak dipakai");
        },
        create: async () => {
            throw new Error("create tidak dipakai");
        },
        getById: async (orderId) => {
            getByIdCalls.push(orderId);
            throw new Error("getById tidak boleh menangkap /parse-chat");
        },
        update: async () => {
            throw new Error("update tidak dipakai");
        },
        delete: async () => {
            throw new Error("delete tidak dipakai");
        },
    };

    const parseChatService: ParseChatUseCase = {
        parse: async (input) => {
            parseCalls.push(input);
            if (options.parseFn) return options.parseFn(input);
            return sampleParseResult;
        },
    };

    const guard: RequestHandler = (_request, _response, next) => next();
    const authGuard: RequestHandler =
        options.authenticated === false
            ? requireAuth({
                  authenticate: async () => {
                      throw new UnauthorizedError("INVALID_SESSION", "Sesi tidak valid");
                  },
              })
            : (_request, response, next) => {
                  response.locals.auth = {
                      session_id: "10",
                      user: { id: "1", full_name: "Test User", email: "test@example.test" },
                      expires_at: new Date("2026-12-30T00:00:00.000Z"),
                  };
                  next();
              };

    const app = createApp({
        authRouter: Router(),
        usersRouter: Router(),
        cateringOrdersRouter: createCateringOrdersRouter(
            new CateringOrdersController(ordersService),
            guard,
            { parseChatController: new ParseChatController(parseChatService) },
        ),
        orderServicesRouter: Router(),
        checkDatabase: async () => undefined,
        orderGuards: {
            requireAuth: authGuard,
            requireOrderOwner: guard,
        },
    });

    return { app, parseCalls, getByIdCalls };
}

describe("POST /api/v1/orders/parse-chat (HTTP)", () => {
    it("mengembalikan 200 dengan envelope sukses dan mem-trim raw_chat", async () => {
        const { app, parseCalls, getByIdCalls } = makeParseChatHttpApp();

        const response = await request(app).post("/api/v1/orders/parse-chat").send({
            raw_chat: "  Pesan 50 nasi kotak besok siang  ",
            reference_date: "2026-12-18",
            source_channel_hint: "whatsapp",
        });

        expect(response.status).to.equal(200);
        expect(response.body).to.deep.equal({
            success: true,
            data: sampleParseResult,
        });
        expect(parseCalls).to.deep.equal([
            {
                raw_chat: "Pesan 50 nasi kotak besok siang",
                reference_date: "2026-12-18",
                source_channel_hint: "whatsapp",
            },
        ]);
        expect(getByIdCalls).to.have.length(0);
    });

    it("menolak input tidak valid dengan 400 VALIDATION_ERROR sebelum memanggil service", async () => {
        const invalidBodies = [
            {},
            { raw_chat: "   " },
            { raw_chat: "a".repeat(8001) },
            { raw_chat: "Pesan 10", reference_date: "2026-02-31" },
            { raw_chat: "Pesan 10", source_channel_hint: "instagram" },
        ];

        for (const body of invalidBodies) {
            const { app, parseCalls } = makeParseChatHttpApp();
            const response = await request(app).post("/api/v1/orders/parse-chat").send(body);

            expect(response.status, JSON.stringify(body)).to.equal(400);
            expect(response.body.success).to.equal(false);
            expect(response.body.error.code).to.equal("VALIDATION_ERROR");
            expect(parseCalls).to.have.length(0);
        }
    });

    it("tanpa sesi mengembalikan 401 dan tidak memanggil service", async () => {
        const { app, parseCalls } = makeParseChatHttpApp({ authenticated: false });

        const response = await request(app)
            .post("/api/v1/orders/parse-chat")
            .send({ raw_chat: "Pesan 20 porsi" });

        expect(response.status).to.equal(401);
        expect(parseCalls).to.have.length(0);
    });

    it("meneruskan 429 AI_QUOTA_EXCEEDED dan 503 AI_SERVICE_UNAVAILABLE sesuai envelope standar", async () => {
        const quotaApp = makeParseChatHttpApp({
            parseFn: async () => {
                throw new TooManyRequestsError("AI_QUOTA_EXCEEDED", "Kuota AI habis");
            },
        });
        const quotaRes = await request(quotaApp.app)
            .post("/api/v1/orders/parse-chat")
            .send({ raw_chat: "Pesan 20 porsi" });

        expect(quotaRes.status).to.equal(429);
        expect(quotaRes.body).to.deep.equal({
            success: false,
            error: {
                code: "AI_QUOTA_EXCEEDED",
                message: "Kuota AI habis",
                details: [],
            },
        });

        const downApp = makeParseChatHttpApp({
            parseFn: async () => {
                throw new ServiceUnavailableError("AI_SERVICE_UNAVAILABLE", "Layanan AI mati");
            },
        });
        const downRes = await request(downApp.app)
            .post("/api/v1/orders/parse-chat")
            .send({ raw_chat: "Pesan 20 porsi" });

        expect(downRes.status).to.equal(503);
        expect(downRes.body).to.deep.equal({
            success: false,
            error: {
                code: "AI_SERVICE_UNAVAILABLE",
                message: "Layanan AI mati",
                details: [],
            },
        });
    });
});
