import type { CreateUserRecord, UpdateUserRecord } from "@/repositories/users.persistence.js";
import type { CreateUserInput, UpdateUserInput } from "@/schemas/services/users/users.schema.js";
import { hashPassword } from "@/utils/password.js";

export async function buildCreateUserRecord(input: CreateUserInput): Promise<CreateUserRecord> {
    return {
        full_name: input.full_name,
        email: input.email,
        password_hash: await hashPassword(input.password),
    };
}

export async function buildUpdateUserRecord(input: UpdateUserInput): Promise<UpdateUserRecord> {
    const { password, ...fields } = input;
    if (password === undefined) return fields;

    return {
        ...fields,
        password_hash: await hashPassword(password),
    };
}
