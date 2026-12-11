import { getPath, loadDummyChats } from "@tests/helpers/fixtures.js";
import { expect } from "chai";
import {
    internalParseChatRequestSchema,
    isDraftReadyToSave,
    PARSE_CHAT_RAW_CHAT_MAX,
    parseChatRequestSchema,
    parseChatResultSchema,
    parsedOrderDraftSchema,
    UNCERTAIN_FIELD_PATTERN,
} from "@/schemas/services/chat/parse-chat.schema.js";

describe("parse-chat contract: request", () => {
    it("menerima raw_chat valid dan men-trim spasi", () => {
        const result = parseChatRequestSchema.safeParse({ raw_chat: "  Pesan 50 porsi  " });
        expect(result.success).to.equal(true);
        if (result.success) expect(result.data.raw_chat).to.equal("Pesan 50 porsi");
    });

    it("menolak raw_chat kosong, hanya spasi, atau tidak ada", () => {
        for (const raw_chat of ["", "   \n", undefined]) {
            expect(
                parseChatRequestSchema.safeParse({ raw_chat }).success,
                String(raw_chat),
            ).to.equal(false);
        }
    });

    it("batas panjang raw_chat: 8000 lolos, 8001 ditolak", () => {
        expect(
            parseChatRequestSchema.safeParse({ raw_chat: "a".repeat(PARSE_CHAT_RAW_CHAT_MAX) })
                .success,
        ).to.equal(true);
        expect(
            parseChatRequestSchema.safeParse({ raw_chat: "a".repeat(PARSE_CHAT_RAW_CHAT_MAX + 1) })
                .success,
        ).to.equal(false);
    });

    it("reference_date harus tanggal kalender valid dan source_channel_hint harus enum", () => {
        expect(
            parseChatRequestSchema.safeParse({ raw_chat: "x", reference_date: "2026-02-31" })
                .success,
        ).to.equal(false);
        expect(
            parseChatRequestSchema.safeParse({
                raw_chat: "x",
                reference_date: "2026-12-06",
                source_channel_hint: "whatsapp",
            }).success,
        ).to.equal(true);
        expect(
            parseChatRequestSchema.safeParse({ raw_chat: "x", source_channel_hint: "telegram" })
                .success,
        ).to.equal(false);
    });

    it("request internal ke FastAPI mewajibkan reference_date", () => {
        expect(internalParseChatRequestSchema.safeParse({ raw_chat: "x" }).success).to.equal(false);
        expect(
            internalParseChatRequestSchema.safeParse({
                raw_chat: "x",
                reference_date: "2026-12-06",
            }).success,
        ).to.equal(true);
    });
});

describe("parse-chat contract: fixture chats/dummy.json", () => {
    const cases = loadDummyChats();

    for (const testCase of cases) {
        it(`${testCase.id}: sesuai skema response`, () => {
            const result = parseChatResultSchema.safeParse({
                outcome: testCase.outcome,
                uncertain_fields: testCase.uncertain_fields,
                warnings: [],
                draft: testCase.expected,
            });
            expect(result.success, JSON.stringify(result.error?.issues)).to.equal(true);
        });

        it(`${testCase.id}: uncertain_fields konsisten dengan null_semantics`, () => {
            for (const path of testCase.uncertain_fields) {
                expect(UNCERTAIN_FIELD_PATTERN.test(path), path).to.equal(true);
                expect(getPath(testCase.expected, path), path).to.equal(null);
            }
        });
    }

    it("hanya outcome parsed yang boleh membawa draft", () => {
        for (const testCase of cases) {
            expect(testCase.expected === null, testCase.id).to.equal(testCase.outcome !== "parsed");
        }
    });

    it("draf siap simpan = lolos createCateringOrderSchema", () => {
        const byId = (id: string) => {
            const found = cases.find((c) => c.id === id)?.expected;
            if (!found) throw new Error(`Fixture ${id} tidak ditemukan`);
            return parsedOrderDraftSchema.parse(found);
        };
        expect(isDraftReadyToSave(byId("d01_prasmanan_lengkap"))).to.equal(true);
        expect(isDraftReadyToSave(byId("d02_multi_hari_nasi_kotak"))).to.equal(true);
        expect(isDraftReadyToSave(byId("d03_jam_tidak_jelas"))).to.equal(false); // meal_period null
        expect(isDraftReadyToSave(byId("d11_alamat_belum_disebut"))).to.equal(false); // delivery_address null
    });

    it("outcome non-parsed dengan draft terisi ditolak", () => {
        const result = parseChatResultSchema.safeParse({
            outcome: "needs_clarification",
            uncertain_fields: [],
            warnings: [],
            draft: { delivery_address: "x", services: [] },
        });
        expect(result.success).to.equal(false);
    });
});
