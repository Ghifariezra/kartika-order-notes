import { z } from "zod";
import { createOrderServiceSchema } from "@/schemas/services/orders/order-services.schema.js";
import { hasAtLeastOneField, money, notesSchema } from "@/schemas/services/orders/shared.schema.js";

// Harus sama dengan CHECK constraint di db/migrations/create/004_create_catering_schema.sql
export const SOURCE_CHANNELS = ["whatsapp", "tiktok", "langsung", "lainnya"] as const;
export type SourceChannel = (typeof SOURCE_CHANNELS)[number];

// ---------- Field dasar (tanpa default, supaya aman dipakai untuk PATCH) ----------

const eventLabel = z
    .string()
    .trim()
    .min(1, "event_label tidak boleh kosong")
    .max(160, "event_label maksimal 160 karakter");

const sourceChannel = z.enum(SOURCE_CHANNELS, {
    error: `source_channel harus salah satu dari: ${SOURCE_CHANNELS.join(", ")}`,
});

const deliveryAddress = z
    .string("delivery_address wajib diisi")
    .trim()
    .min(1, "delivery_address tidak boleh kosong")
    .max(500, "delivery_address maksimal 500 karakter");

// ---------- Create: POST /orders ----------
// Satu order selalu membawa minimal satu jadwal makan (beserta menu-nya) dan disimpan dalam satu transaksi.

export const createCateringOrderSchema = z.object({
    event_label: eventLabel.nullable().default(null),
    source_channel: sourceChannel.nullable().default(null),
    delivery_address: deliveryAddress,
    total_amount: money("total_amount").nullable().default(null),
    notes: notesSchema.nullable().default(null),
    services: z.array(createOrderServiceSchema).min(1, "services minimal berisi satu jadwal makan"),
});

// ---------- Update: PATCH /orders/:orderId ----------
// Hanya header order. Jadwal makan dan menu diubah lewat endpoint masing-masing.
// Field yang tidak dikirim = tidak diubah. Kirim null untuk mengosongkan kolom nullable.

export const updateCateringOrderSchema = z
    .object({
        event_label: eventLabel.nullable().optional(),
        source_channel: sourceChannel.nullable().optional(),
        delivery_address: deliveryAddress.optional(),
        total_amount: money("total_amount").nullable().optional(),
        notes: notesSchema.nullable().optional(),
    })
    .refine(hasAtLeastOneField, "Minimal satu field harus dikirim");

// ---------- Query: GET /orders (daftar + pencarian) ----------

export const listCateringOrdersQuerySchema = z
    .object({
        q: z.string().trim().min(1).max(100).optional(), // cari di event_label, alamat, dan nama menu
        source_channel: sourceChannel.optional(),
        date_from: z.iso.date("date_from harus berformat YYYY-MM-DD").optional(), // tanggal jadwal makan
        date_to: z.iso.date("date_to harus berformat YYYY-MM-DD").optional(),
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
    })
    .refine((v) => !v.date_from || !v.date_to || v.date_from <= v.date_to, {
        message: "date_from tidak boleh setelah date_to",
        path: ["date_from"],
    });

// ---------- Query: GET /orders/recap (rekap bulanan) ----------

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Bulan harus berformat YYYY-MM");

export const recapQuerySchema = z
    .object({ from: month, to: month })
    .refine((v) => v.from <= v.to, { message: "from tidak boleh setelah to", path: ["from"] });

// ---------- Tipe ----------

export type CreateCateringOrderInput = z.infer<typeof createCateringOrderSchema>;
export type UpdateCateringOrderInput = z.infer<typeof updateCateringOrderSchema>;
export type ListCateringOrdersQuery = z.infer<typeof listCateringOrdersQuerySchema>;
export type RecapQuery = z.infer<typeof recapQuerySchema>;

// Baris mentah dari pg. BIGINT -> string, TIMESTAMPTZ -> Date.
export interface CateringOrderRow {
    id: string;
    user_id: string | null;
    event_label: string | null;
    source_channel: SourceChannel | null;
    delivery_address: string;
    total_amount: string | null;
    notes: string | null;
    created_at: Date;
    updated_at: Date;
}
