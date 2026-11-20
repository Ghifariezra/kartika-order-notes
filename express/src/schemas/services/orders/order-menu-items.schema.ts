import { z } from "zod";
import {
    bigintIdSchema,
    hasAtLeastOneField,
    notesSchema,
} from "@/schemas/services/orders/shared.schema.js";

const SMALLINT_MAX = 32_767;

const itemName = z
    .string()
    .trim()
    .min(1, "item_name tidak boleh kosong")
    .max(180, "item_name maksimal 180 karakter");

const quantity = z
    .number("quantity harus berupa angka")
    .positive("quantity harus lebih dari 0")
    .max(99_999_999.99, "quantity terlalu besar")
    .refine((value) => {
        const roundedToCents = Number(value.toFixed(2));
        const tolerance = Number.EPSILON * Math.max(1, Math.abs(value)) * 4;
        return Math.abs(value - roundedToCents) <= tolerance;
    }, "quantity maksimal dua angka desimal"); // NUMERIC(10,2)

const quantityUnit = z
    .string()
    .trim()
    .min(1, "quantity_unit tidak boleh kosong")
    .max(24, "quantity_unit maksimal 24 karakter");

const sortOrder = z
    .number("sort_order harus berupa angka")
    .int("sort_order harus bilangan bulat")
    .min(1, "sort_order harus lebih dari 0")
    .max(SMALLINT_MAX, "sort_order terlalu besar");

// ---------- Create: dipakai untuk menu_items[] di dalam jadwal makan dan POST item tunggal ----------
// sort_order kosong -> service mengisi urutan array (index + 1) atau urutan berikutnya untuk POST tunggal.

export const createOrderMenuItemSchema = z.object({
    item_name: itemName,
    quantity: quantity.nullable().default(null),
    quantity_unit: quantityUnit.nullable().default(null),
    sort_order: sortOrder.optional(),
    notes: notesSchema.nullable().default(null),
});

// ---------- Update: PATCH /orders/:orderId/services/:serviceId/menu-items/:itemId ----------
// Field yang tidak dikirim = tidak diubah. Kirim null untuk mengosongkan kolom nullable.

export const updateOrderMenuItemSchema = z
    .object({
        item_name: itemName.optional(),
        quantity: quantity.nullable().optional(),
        quantity_unit: quantityUnit.nullable().optional(),
        sort_order: sortOrder.optional(),
        notes: notesSchema.nullable().optional(),
    })
    .refine(hasAtLeastOneField, "Minimal satu field harus dikirim");

// ---------- Params ----------

export const orderMenuItemParamsSchema = z.object({
    orderId: bigintIdSchema,
    serviceId: bigintIdSchema,
    itemId: bigintIdSchema,
});

// ---------- Tipe ----------

export type CreateOrderMenuItemInput = z.infer<typeof createOrderMenuItemSchema>;
export type UpdateOrderMenuItemInput = z.infer<typeof updateOrderMenuItemSchema>;
export type OrderMenuItemParams = z.infer<typeof orderMenuItemParamsSchema>;

// Baris mentah dari pg. BIGINT -> string, NUMERIC -> string, SMALLINT -> number.
export interface OrderMenuItemRow {
    id: string;
    service_id: string;
    item_name: string;
    quantity: string | null;
    quantity_unit: string | null;
    sort_order: number;
    notes: string | null;
    created_at: Date;
}
