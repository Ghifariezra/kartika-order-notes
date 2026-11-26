import { expect } from "chai";
import { signInSchema, signUpSchema } from "@/schemas/services/auth/auth.schema.js";

describe("auth schemas", () => {
    it("normalizes signup name and email while preserving password whitespace", () => {
        const parsed = signUpSchema.parse({
            full_name: "  Test User ",
            email: " TEST@Example.Test ",
            password: "correct horse battery staple ",
        });

        expect(parsed).to.deep.equal({
            full_name: "Test User",
            email: "test@example.test",
            password: "correct horse battery staple ",
        });
    });

    it("validates signin credentials without requiring a full name", () => {
        expect(
            signInSchema.parse({
                email: " USER@example.test ",
                password: "correct horse battery staple",
            }),
        ).to.deep.equal({
            email: "user@example.test",
            password: "correct horse battery staple",
        });
    });

    it("rejects invalid emails and password boundaries for signup and signin", () => {
        for (const email of ["invalid", "a@b", ""]) {
            expect(
                signInSchema.safeParse({ email, password: "correct horse battery staple" }).success,
                email,
            ).to.equal(false);
        }

        for (const password of ["short", "x".repeat(129)]) {
            expect(
                signInSchema.safeParse({ email: "user@example.test", password }).success,
                `password length ${password.length}`,
            ).to.equal(false);
        }

        expect(
            signUpSchema.safeParse({
                full_name: " ",
                email: "user@example.test",
                password: "correct horse battery staple",
            }).success,
        ).to.equal(false);
    });
});
