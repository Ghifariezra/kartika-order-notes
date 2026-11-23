import { z } from "zod";
import { bigintIdSchema, hasAtLeastOneField } from "@/schemas/services/orders/shared.schema.js";

const fullNameSchema = z
    .string()
    .trim()
    .min(1, "full_name tidak boleh kosong")
    .max(120, "full_name maksimal 120 karakter");

const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "email maksimal 254 karakter")
    .email("email harus berupa alamat email yang valid");

// Password tidak di-trim agar spasi di dalam passphrase tetap bermakna.
const passwordSchema = z
    .string()
    .min(12, "password minimal 12 karakter")
    .max(128, "password maksimal 128 karakter");

export const createUserSchema = z.object({
    full_name: fullNameSchema,
    email: emailSchema,
    password: passwordSchema,
});

export const updateUserSchema = z
    .object({
        full_name: fullNameSchema.optional(),
        email: emailSchema.optional(),
        password: passwordSchema.optional(),
        is_active: z.boolean().optional(),
    })
    .refine(hasAtLeastOneField, "Minimal satu field harus dikirim");

export const userIdParamsSchema = z.object({
    userId: bigintIdSchema,
});

export const listUsersQuerySchema = z.object({
    q: z.string().trim().min(1).max(100).optional(),
    is_active: z
        .enum(["true", "false"])
        .transform((value) => value === "true")
        .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserIdParams = z.infer<typeof userIdParamsSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export interface UserRow {
    id: string;
    full_name: string;
    email: string;
    is_active: boolean;
    created_at: Date;
    updated_at: Date;
}
