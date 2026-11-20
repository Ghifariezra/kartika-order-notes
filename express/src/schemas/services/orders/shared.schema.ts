import { z } from "zod";

const BIGINT_MAX = "9223372036854775807";
const POSITIVE_BIGINT_ID_PATTERN = /^[1-9]\d*$/;

function isWithinBigintRange(value: string): boolean {
    // The regex reports malformed IDs; this refinement only adds an overflow error.
    if (!POSITIVE_BIGINT_ID_PATTERN.test(value)) return true;
    if (value.length < BIGINT_MAX.length) return true;
    return value.length === BIGINT_MAX.length && value <= BIGINT_MAX;
}

export const INT_MAX = 2_147_483_647; // INTEGER

// BIGINT dari/ke pg berupa string
export const bigintIdSchema = z
    .string()
    .regex(POSITIVE_BIGINT_ID_PATTERN, "ID harus berupa angka bulat positif")
    .refine(isWithinBigintRange, "ID melebihi batas BIGINT");

export const orderIdParamsSchema = z.object({ orderId: bigintIdSchema });

// Nominal rupiah: BIGINT >= 0, dikirim sebagai bilangan bulat
export const money = (field: string) =>
    z
        .number(`${field} harus berupa angka`)
        .int(`${field} harus bilangan bulat rupiah`)
        .min(0, `${field} tidak boleh negatif`);

export const notesSchema = z.string().trim().max(2000, "notes maksimal 2000 karakter");

/** Reusable guard for PATCH schemas that must contain at least one field. */
export const hasAtLeastOneField = (value: object): boolean => Object.keys(value).length > 0;
