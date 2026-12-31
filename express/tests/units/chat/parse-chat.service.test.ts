import { mock } from "node:test";
import { expect } from "chai";
import { ServiceUnavailableError, TooManyRequestsError } from "@/errors/http-error.js";
import { type AiParserClient, HttpAiParserClient } from "@/infrastructure/ai-parser.client.js";
import type { InternalParseChatRequest } from "@/schemas/services/chat/parse-chat.schema.js";
import { getTodayJakartaIsoDate, ParseChatService } from "@/services/parse-chat.service.js";

const validParsedPayload = {
    outcome: "parsed" as const,
    uncertain_fields: ["delivery_address"],
    warnings: ["Alamat pengiriman belum disebutkan di chat."],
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
                menu_items: [
                    {
                        item_name: "Nasi putih",
                        quantity: null,
                        quantity_unit: null,
                        sort_order: 1,
                        notes: null,
                    },
                ],
            },
        ],
    },
};

describe("HttpAiParserClient", () => {
    it("mengirim POST /api/v1/parse-order-chat dengan header X-Internal-Key", async () => {
        let capturedUrl = "";
        let capturedInit: RequestInit | undefined;

        const client = new HttpAiParserClient({
            baseUrl: "https://ai.example.test/",
            internalKey: "secret-key",
            fetchImpl: async (url, init) => {
                capturedUrl = String(url);
                capturedInit = init;
                return new Response(JSON.stringify(validParsedPayload), { status: 200 });
            },
        });

        const result = await client.parseOrderChat({
            raw_chat: "Pesan 50 porsi siang",
            reference_date: "2026-12-18",
        });

        expect(capturedUrl).to.equal("https://ai.example.test/api/v1/parse-order-chat");
        expect(capturedInit?.method).to.equal("POST");
        expect(capturedInit?.redirect).to.equal("error");
        expect(
            ((capturedInit?.headers ?? {}) as Record<string, string>)["X-Internal-Key"],
        ).to.equal("secret-key");
        expect(result).to.deep.equal(validParsedPayload);
    });

    it("menolak baseUrl dengan protokol selain http:// atau https://", () => {
        expect(() => new HttpAiParserClient({ baseUrl: "file:///etc/passwd" })).to.throw(
            "AI_SERVICE_URL harus menggunakan protokol http:// atau https://",
        );
    });

    it("memetakan HTTP 429 ke TooManyRequestsError AI_QUOTA_EXCEEDED", async () => {
        const client = new HttpAiParserClient({
            baseUrl: "https://ai.example.test",
            fetchImpl: async () =>
                new Response(JSON.stringify({ detail: { code: "AI_QUOTA_EXCEEDED" } }), {
                    status: 429,
                }),
        });

        let caught: unknown;
        try {
            await client.parseOrderChat({ raw_chat: "Pesan 10", reference_date: "2026-12-18" });
        } catch (error) {
            caught = error;
        }

        expect(caught).to.be.instanceOf(TooManyRequestsError);
        expect((caught as TooManyRequestsError).code).to.equal("AI_QUOTA_EXCEEDED");
        expect((caught as TooManyRequestsError).statusCode).to.equal(429);
    });

    it("memetakan status non-2xx lain, timeout/abort, network error, dan JSON rusak ke 503 AI_SERVICE_UNAVAILABLE", async () => {
        const failingClients = [
            new HttpAiParserClient({
                baseUrl: "https://ai.example.test",
                fetchImpl: async () => new Response("Internal Error", { status: 500 }),
            }),
            new HttpAiParserClient({
                baseUrl: "https://ai.example.test",
                fetchImpl: async () => new Response("Unauthorized", { status: 401 }),
            }),
            new HttpAiParserClient({
                baseUrl: "https://ai.example.test",
                fetchImpl: async () => {
                    throw new Error("ECONNREFUSED");
                },
            }),
            new HttpAiParserClient({
                baseUrl: "https://ai.example.test",
                timeoutMs: 10,
                fetchImpl: (_url, init) =>
                    new Promise((_resolve, reject) => {
                        init?.signal?.addEventListener("abort", () => {
                            reject(new DOMException("Aborted", "AbortError"));
                        });
                    }),
            }),
            new HttpAiParserClient({
                baseUrl: "https://ai.example.test",
                fetchImpl: async () => new Response("not-json", { status: 200 }),
            }),
            new HttpAiParserClient({
                baseUrl: "https://ai.example.test",
                timeoutMs: 15,
                fetchImpl: async (_url, init) =>
                    ({
                        ok: true,
                        status: 200,
                        json: () =>
                            new Promise((_resolve, reject) => {
                                init?.signal?.addEventListener("abort", () => {
                                    reject(new DOMException("Aborted", "AbortError"));
                                });
                            }),
                    }) as unknown as Response,
            }),
        ];

        for (const client of failingClients) {
            let caught: unknown;
            try {
                await client.parseOrderChat({ raw_chat: "Pesan 10", reference_date: "2026-12-18" });
            } catch (error) {
                caught = error;
            }
            expect(caught).to.be.instanceOf(ServiceUnavailableError);
            expect((caught as ServiceUnavailableError).code).to.equal("AI_SERVICE_UNAVAILABLE");
            expect((caught as ServiceUnavailableError).statusCode).to.equal(503);
        }
    });

    it("secara default menunggu balasan AI yang lambat dan baru memutus pada detik ke-85", async () => {
        mock.timers.enable({ apis: ["setTimeout"] });
        try {
            let signal: AbortSignal | null | undefined;
            let respond: (response: Response) => void = () => undefined;
            const client = new HttpAiParserClient({
                baseUrl: "https://ai.example.test",
                fetchImpl: (_url, init) => {
                    signal = init?.signal;
                    return new Promise((resolve) => {
                        respond = resolve;
                    });
                },
            });

            const pending = client.parseOrderChat({
                raw_chat: "Pesan 10",
                reference_date: "2026-12-18",
            });

            mock.timers.tick(84_999);
            expect(signal?.aborted).to.equal(false);
            mock.timers.tick(1);
            expect(signal?.aborted).to.equal(true);

            respond(new Response(JSON.stringify(validParsedPayload), { status: 200 }));
            await pending;
        } finally {
            mock.timers.reset();
        }
    });
});

describe("ParseChatService", () => {
    it("mengisi reference_date default zona Asia/Jakarta jika tidak dikirim dan meneruskan source_channel_hint", async () => {
        const sentInputs: InternalParseChatRequest[] = [];
        const stubClient: AiParserClient = {
            parseOrderChat: async (input) => {
                sentInputs.push(input);
                return validParsedPayload;
            },
        };
        // 2026-12-18T18:30:00Z = 2026-12-19 01:30 WIB (Asia/Jakarta).
        const fixedNow = new Date("2026-12-18T18:30:00.000Z");
        expect(getTodayJakartaIsoDate(fixedNow)).to.equal("2026-12-19");

        const service = new ParseChatService(stubClient, () => fixedNow);
        const result = await service.parse({
            raw_chat: "Pesan 50 porsi siang",
            source_channel_hint: "whatsapp",
        });

        expect(sentInputs).to.deep.equal([
            {
                raw_chat: "Pesan 50 porsi siang",
                reference_date: "2026-12-19",
                source_channel_hint: "whatsapp",
            },
        ]);
        expect(result).to.deep.equal(validParsedPayload);
    });

    it("menerima outcome needs_clarification yang memenuhi kontrak", async () => {
        const clarification = {
            outcome: "needs_clarification" as const,
            uncertain_fields: [],
            warnings: ["Detail pesanan belum jelas."],
            draft: null,
        };
        const service = new ParseChatService({
            parseOrderChat: async () => clarification,
        });

        const result = await service.parse({
            raw_chat: "Halo mas",
            reference_date: "2026-12-18",
        });
        expect(result).to.deep.equal(clarification);
    });

    it("menolak balasan AI invalid atau empty_input dengan 503 AI_SERVICE_UNAVAILABLE", async () => {
        const invalidPayloads: unknown[] = [
            { outcome: "unparseable", uncertain_fields: [], warnings: [], draft: null },
            {
                ...validParsedPayload,
                uncertain_fields: ["services[0].menu_items"],
            },
            {
                outcome: "empty_input",
                uncertain_fields: [],
                warnings: ["Teks kosong"],
                draft: null,
            },
        ];

        for (const payload of invalidPayloads) {
            const service = new ParseChatService({
                parseOrderChat: async () => payload,
            });
            let caught: unknown;
            try {
                await service.parse({ raw_chat: "Pesan 10", reference_date: "2026-12-18" });
            } catch (error) {
                caught = error;
            }
            expect(caught).to.be.instanceOf(ServiceUnavailableError);
            expect((caught as ServiceUnavailableError).code).to.equal("AI_SERVICE_UNAVAILABLE");
        }
    });
});
