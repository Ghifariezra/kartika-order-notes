import { z } from "zod";
import { createOrderMenuItemSchema } from "@/schemas/services/orders/order-menu-items.schema.js";
import {
    bigintIdSchema,
    hasAtLeastOneField,
    INT_MAX,
    money,
    notesSchema,
    orderIdParamsSchema,
} from "@/schemas/services/orders/shared.schema.js";

export { bigintIdSchema, orderIdParamsSchema };

// Harus sama dengan CHECK constraint di db/migrations/create/004_create_catering_schema.sql
export const MEAL_PERIODS = ["pagi", "siang", "malam"] as const;
export const SERVING_STYLES = ["prasmanan", "nasi_kotak", "lainnya"] as const;

export type MealPeriod = (typeof MEAL_PERIODS)[number];
export type ServingStyle = (typeof SERVING_STYLES)[number];

// ---------- Field dasar (tanpa default, supaya aman dipakai untuk PATCH) ----------

const serviceDate = z.iso.date("service_date harus tanggal valid berformat YYYY-MM-DD");

const mealPeriod = z.enum(MEAL_PERIODS, {
    error: `meal_period harus salah satu dari: ${MEAL_PERIODS.join(", ")}`,
});

const readyTime = z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "ready_time harus berformat HH:MM (00:00-23:59)");

const portionCount = z
    .number("portion_count harus berupa angka")
    .int("portion_count harus bilangan bulat")
    .min(1, "portion_count harus lebih dari 0")
    .max(INT_MAX, "portion_count terlalu besar");

const servingStyle = z.enum(SERVING_STYLES, {
    error: `serving_style harus salah satu dari: ${SERVING_STYLES.join(", ")}`,
});

const packageName = z
    .string()
    .trim()
    .min(1, "package_name tidak boleh kosong")
    .max(120, "package_name maksimal 120 karakter");

// ---------- Create: POST /orders/:orderId/services (juga dipakai untuk services[] di pembuatan order) ----------

export const createOrderServiceSchema = z.object({
    service_date: serviceDate,
    meal_period: mealPeriod,
    ready_time: readyTime.nullable().default(null),
    portion_count: portionCount,
    serving_style: servingStyle.nullable().default(null),
    package_name: packageName.nullable().default(null),
    unit_price: money("unit_price").nullable().default(null),
    service_amount: money("service_amount").nullable().default(null),
    notes: notesSchema.nullable().default(null),
    menu_items: z.array(createOrderMenuItemSchema).default([]),
});

// ---------- Update: PATCH /orders/:orderId/services/:serviceId ----------
// Field yang tidak dikirim = tidak diubah. Kirim null untuk mengosongkan kolom nullable.
// menu_items bila dikirim MENGGANTI seluruh daftar menu jadwal ini.

export const updateOrderServiceSchema = z
    .object({
        service_date: serviceDate.optional(),
        meal_period: mealPeriod.optional(),
        ready_time: readyTime.nullable().optional(),
        portion_count: portionCount.optional(),
        serving_style: servingStyle.nullable().optional(),
        package_name: packageName.nullable().optional(),
        unit_price: money("unit_price").nullable().optional(),
        service_amount: money("service_amount").nullable().optional(),
        notes: notesSchema.nullable().optional(),
        menu_items: z.array(createOrderMenuItemSchema).optional(),
    })
    .refine(hasAtLeastOneField, "Minimal satu field harus dikirim");

// ---------- Params ----------

export const orderServiceParamsSchema = z.object({
    orderId: bigintIdSchema,
    serviceId: bigintIdSchema,
});

// ---------- Tipe ----------

export type CreateOrderServiceInput = z.infer<typeof createOrderServiceSchema>;
export type UpdateOrderServiceInput = z.infer<typeof updateOrderServiceSchema>;
export type OrderServiceParams = z.infer<typeof orderServiceParamsSchema>;

// Baris mentah dari pg. BIGINT -> string, DATE -> Date, TIME -> "HH:MM:SS".
// Service wajib menormalkan ini (mis. to_char(service_date, 'YYYY-MM-DD'),
// to_char(ready_time, 'HH24:MI')) sebelum dikirim ke client.
export interface OrderServiceRow {
    id: string;
    order_id: string;
    service_date: Date;
    meal_period: (typeof MEAL_PERIODS)[number];
    ready_time: string | null;
    portion_count: number;
    serving_style: (typeof SERVING_STYLES)[number] | null;
    package_name: string | null;
    unit_price: string | null;
    service_amount: string | null;
    notes: string | null;
    created_at: Date;
    updated_at: Date;
}
