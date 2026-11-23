import type { UserRecord } from "@/repositories/users.repository.js";

export function makeUserRecord(overrides: Partial<UserRecord> = {}): UserRecord {
    return {
        id: "1",
        full_name: "Ghifariezra",
        email: "ghifariezra@example.test",
        is_active: true,
        created_at: new Date("2026-11-23T00:00:00.000Z"),
        updated_at: new Date("2026-11-23T00:00:00.000Z"),
        ...overrides,
    };
}
