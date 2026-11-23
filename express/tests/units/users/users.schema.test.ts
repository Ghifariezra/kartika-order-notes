import { expect } from "chai";
import {
    createUserSchema,
    listUsersQuerySchema,
    updateUserSchema,
    userIdParamsSchema,
} from "@/schemas/services/users/users.schema.js";

describe("users schemas", () => {
    it("normalizes names and email addresses on create", () => {
        const parsed = createUserSchema.parse({
            full_name: "  Ghifariezra  ",
            email: "  GHIFARIEZRA@Example.Test ",
            password: "correct horse battery staple",
        });

        expect(parsed).to.deep.equal({
            full_name: "Ghifariezra",
            email: "ghifariezra@example.test",
            password: "correct horse battery staple",
        });
    });

    it("rejects invalid email and password boundaries", () => {
        for (const email of ["not-an-email", "a@b", ""]) {
            expect(
                createUserSchema.safeParse({
                    full_name: "Test User",
                    email,
                    password: "correct horse battery staple",
                }).success,
                email,
            ).to.equal(false);
        }

        for (const password of ["short", "x".repeat(129)]) {
            expect(
                createUserSchema.safeParse({
                    full_name: "Test User",
                    email: "test@example.test",
                    password,
                }).success,
                `password length ${password.length}`,
            ).to.equal(false);
        }
    });

    it("rejects blank and oversized full names", () => {
        for (const full_name of [" ", "x".repeat(121)]) {
            expect(
                createUserSchema.safeParse({
                    full_name,
                    email: "test@example.test",
                    password: "correct horse battery staple",
                }).success,
            ).to.equal(false);
        }
    });

    it("requires at least one valid field for PATCH", () => {
        expect(updateUserSchema.safeParse({}).success).to.equal(false);
        expect(updateUserSchema.parse({ is_active: false })).to.deep.equal({ is_active: false });
        expect(updateUserSchema.parse({ email: "USER@example.test" })).to.deep.equal({
            email: "user@example.test",
        });
    });

    it("parses filters and pagination defaults", () => {
        expect(listUsersQuerySchema.parse({})).to.deep.equal({
            page: 1,
            limit: 20,
        });
        expect(
            listUsersQuerySchema.parse({
                q: "  Ghifari ",
                is_active: "false",
                page: "2",
                limit: "10",
            }),
        ).to.deep.equal({
            q: "Ghifari",
            is_active: false,
            page: 2,
            limit: 10,
        });
        expect(listUsersQuerySchema.safeParse({ limit: "101" }).success).to.equal(false);
        expect(listUsersQuerySchema.safeParse({ is_active: "yes" }).success).to.equal(false);
    });

    it("validates user IDs as positive PostgreSQL BIGINT values", () => {
        expect(userIdParamsSchema.safeParse({ userId: "1" }).success).to.equal(true);
        expect(userIdParamsSchema.safeParse({ userId: "9223372036854775807" }).success).to.equal(
            true,
        );
        for (const userId of ["0", "01", "-1", "9223372036854775808"]) {
            expect(userIdParamsSchema.safeParse({ userId }).success, userId).to.equal(false);
        }
    });
});
