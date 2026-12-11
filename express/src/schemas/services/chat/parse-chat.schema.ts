import { z } from "zod";
import {
    createCateringOrderSchema,
    SOURCE_CHANNELS,
} from "@/schemas/services/orders/catering-orders.schema.js";
import { createOrderServiceSchema } from "@/schemas/services/orders/order-services.schema.js";

/**
 * Kontrak Express <-> Frontend <-> FastAPI untuk fitur "tempel chat -> draf pesanan".
 * Sumber kebenaran tunggal: dokumen docs/api-contract.md (Issue #1) harus selalu sama dengan file ini.
 *
 * Aturan inti:
 * - Draf adalah createCateringOrderSchema versi longgar: field wajib DB boleh null
 *   (delivery_address, service_date, meal_period, portion_count) karena AI dilarang menebak.
 * - Draf SIAP SIMPAN jika dan hanya jika createCateringOrderSchema.safeParse(draft).success === true.
 */

export const PARSE_CHAT_RAW_CHAT_MAX = 8000;

export const PARSE_CHAT_OUTCOMES = ["parsed", "needs_clarification", "empty_input"] as const;
export type ParseChatOutcome = (typeof PARSE_CHAT_OUTCOMES)[number];

export const PARSE_CHAT_ERROR_CODES = {
    VALIDATION_ERROR: { status: 400 },
    RATE_LIMITED: { status: 429 },
    AI_QUOTA_EXCEEDED: { status: 429 },
    AI_SERVICE_UNAVAILABLE: { status: 503 },
} as const;

// ---------- Request: POST /api/v1/orders/parse-chat (Frontend -> Express) ----------

export const parseChatRequestSchema = z.object({
    raw_chat: z
        .string("raw_chat wajib diisi")
        .trim()
        .min(1, "raw_chat tidak boleh kosong")
        .max(PARSE_CHAT_RAW_CHAT_MAX, `raw_chat maksimal ${PARSE_CHAT_RAW_CHAT_MAX} karakter`),
    reference_date: z.iso.date("reference_date harus berformat YYYY-MM-DD").optional(),
    source_channel_hint: z
        .enum(SOURCE_CHANNELS, {
            error: `source_channel_hint harus salah satu dari: ${SOURCE_CHANNELS.join(", ")}`,
        })
        .optional(),
});

// ---------- Request internal: POST {AI_SERVICE_URL}/api/v1/parse-order-chat (Express -> FastAPI) ----------
// Express selalu mengisi reference_date (default: hari ini zona Asia/Jakarta).
// Teks kosong tidak pernah diteruskan oleh Express, tetapi FastAPI tetap membalas empty_input
// jika dipanggil langsung (uji FastAPI berdiri sendiri).

export const internalParseChatRequestSchema = parseChatRequestSchema.extend({
    raw_chat: z.string("raw_chat wajib diisi").max(PARSE_CHAT_RAW_CHAT_MAX),
    reference_date: z.iso.date("reference_date harus berformat YYYY-MM-DD"),
});

// ---------- Draf ----------

const draftService = createOrderServiceSchema.extend({
    service_date: createOrderServiceSchema.shape.service_date.nullable(),
    meal_period: createOrderServiceSchema.shape.meal_period.nullable(),
    portion_count: createOrderServiceSchema.shape.portion_count.nullable(),
});

export const parsedOrderDraftSchema = createCateringOrderSchema.extend({
    delivery_address: createCateringOrderSchema.shape.delivery_address.nullable(),
    services: z.array(draftService).min(1, "draft.services minimal berisi satu jadwal makan"),
});

// Path field tidak pasti. Format dikunci agar frontend dapat memetakan langsung ke input form:
// "delivery_address", "services[0].meal_period", "services[1].menu_items[2].item_name"
export const UNCERTAIN_FIELD_PATTERN =
    /^(?:(?:event_label|source_channel|delivery_address|total_amount|notes)|services\[\d+\]\.(?:service_date|meal_period|ready_time|portion_count|serving_style|package_name|unit_price|service_amount|notes)|services\[\d+\]\.menu_items\[\d+\]\.(?:item_name|quantity|quantity_unit|notes))$/;

const uncertainField = z
    .string()
    .regex(UNCERTAIN_FIELD_PATTERN, "path uncertain_fields tidak valid");

// ---------- Response data (isi `data` pada envelope sukses) ----------

const parsedResult = z.object({
    outcome: z.literal("parsed"),
    uncertain_fields: z.array(uncertainField),
    warnings: z.array(z.string()),
    draft: parsedOrderDraftSchema,
});

const noDraftResult = <O extends "needs_clarification" | "empty_input">(outcome: O) =>
    z.object({
        outcome: z.literal(outcome),
        uncertain_fields: z.array(uncertainField).length(0),
        warnings: z.array(z.string()),
        draft: z.null(),
    });

export const parseChatResultSchema = z.discriminatedUnion("outcome", [
    parsedResult,
    noDraftResult("needs_clarification"),
    noDraftResult("empty_input"),
]);

// ---------- Tipe ----------

export type ParseChatRequest = z.infer<typeof parseChatRequestSchema>;
export type InternalParseChatRequest = z.infer<typeof internalParseChatRequestSchema>;
export type ParsedOrderDraft = z.infer<typeof parsedOrderDraftSchema>;
export type ParseChatResult = z.infer<typeof parseChatResultSchema>;

/** Draf siap dikirim ke POST /orders tanpa koreksi lagi? */
export function isDraftReadyToSave(draft: ParsedOrderDraft): boolean {
    return createCateringOrderSchema.safeParse(draft).success;
}
