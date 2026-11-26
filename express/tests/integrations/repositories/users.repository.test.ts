import { randomBytes } from "node:crypto";
import {
    cleanupOrdersByPrefix,
    cleanupUsersByPrefix,
    pgErrorCode,
    testLabel,
} from "@tests/helpers/db.js";
import { expect } from "chai";
import { pool, query } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgAuthRepository } from "@/repositories/auth.repository.js";
import { PgUsersRepository } from "@/repositories/users.repository.js";

const prefix = testLabel();
const database = new PostgresDatabase(pool);
const repository = new PgUsersRepository(database);
const authRepository = new PgAuthRepository(database);

function input(suffix: string) {
    return {
        full_name: `Test User ${suffix}`,
        email: `${prefix}+${suffix}@example.test`,
        password_hash: "scrypt$test-hash-not-used-for-login",
    };
}

describe("PgUsersRepository (PostgreSQL integration)", function () {
    this.timeout(60_000);

    after(async () => {
        await cleanupOrdersByPrefix(prefix);
        await cleanupUsersByPrefix(prefix);
    });

    it("creates and reads a public user record without selecting password_hash", async () => {
        const created = await repository.create(input("create"));
        expect(created.id).to.be.a("string");
        expect(created.full_name).to.equal("Test User create");
        expect(created.email).to.equal(`${prefix}+create@example.test`);
        expect(created.is_active).to.equal(true);
        expect(created).not.to.have.property("password_hash");

        const found = await repository.findById(created.id);
        expect(found?.id).to.equal(created.id);
        expect(found).not.to.have.property("password_hash");
    });

    it("filters and paginates users by name/email and active state", async () => {
        const active = await repository.create(input("active"));
        const inactive = await repository.create(input("inactive"));
        await repository.deactivate(inactive.id);

        const page = await repository.findAll({
            q: prefix,
            is_active: true,
            page: 1,
            limit: 1,
        });
        expect(page.items).to.have.length(1);
        expect(page.pagination.total).to.be.greaterThan(0);
        expect(page.pagination.page).to.equal(1);
        expect(page.items[0]?.is_active).to.equal(true);

        const inactivePage = await repository.findAll({
            q: "inactive",
            is_active: false,
            page: 1,
            limit: 20,
        });
        expect(inactivePage.items.map((user) => user.id)).to.include(inactive.id);
        expect(inactivePage.items.every((user) => !user.is_active)).to.equal(true);
        expect(active.is_active).to.equal(true);
    });

    it("updates user fields and refreshes updated_at", async () => {
        const created = await repository.create(input("update"));
        const updated = await repository.update(created.id, {
            full_name: "Updated Test User",
            email: `${prefix}+updated@example.test`,
        });
        expect(updated?.full_name).to.equal("Updated Test User");
        expect(updated?.email).to.equal(`${prefix}+updated@example.test`);
        expect(updated?.updated_at.getTime()).to.be.at.least(created.updated_at.getTime());
    });

    it("maps duplicate emails to a stable conflict error", async () => {
        const created = await repository.create(input("duplicate"));
        const error = await repository
            .create({
                ...input("duplicate"),
                full_name: "Another User",
            })
            .then(
                () => null,
                (reason: unknown) => reason,
            );

        expect(error).to.be.instanceOf(Error);
        expect((error as Error & { code?: string }).code).to.equal("USER_EMAIL_EXISTS");
        expect(created.email).to.equal(`${prefix}+duplicate@example.test`);
    });

    it("maps duplicate emails to a stable conflict error when updating", async () => {
        const existing = await repository.create(input("update-duplicate-existing"));
        const target = await repository.create(input("update-duplicate-target"));

        const error = await repository.update(target.id, { email: existing.email }).then(
            () => null,
            (reason: unknown) => reason,
        );

        expect(error).to.be.instanceOf(Error);
        expect((error as Error & { code?: string }).code).to.equal("USER_EMAIL_EXISTS");
    });

    it("keeps the user-order relationship and uses soft deactivation", async () => {
        const user = await repository.create(input("owner"));
        const { rows } = await query<{ id: string }>(
            `INSERT INTO catering_orders (event_label, delivery_address, user_id)
             VALUES ($1, $2, $3)
             RETURNING id`,
            [`${prefix}:owned-order`, "Alamat test", user.id],
        );
        const orderId = rows[0]?.id;
        expect(orderId).to.be.a("string");

        const deleteCode = await pgErrorCode(query("DELETE FROM users WHERE id = $1", [user.id]));
        expect(deleteCode).to.equal("23001");

        const deactivated = await repository.deactivate(user.id);
        expect(deactivated?.is_active).to.equal(false);

        const relation = await query<{ user_id: string | null }>(
            "SELECT user_id FROM catering_orders WHERE id = $1",
            [orderId],
        );
        expect(relation.rows[0]?.user_id).to.equal(user.id);
    });

    it("keeps updated_at unchanged when an inactive user is deactivated again", async () => {
        const created = await repository.create(input("deactivate-repeat"));

        const firstDeactivation = await repository.deactivate(created.id);

        expect(firstDeactivation?.is_active).to.equal(false);

        const secondDeactivation = await repository.deactivate(created.id);

        expect(secondDeactivation?.is_active).to.equal(false);
        expect(secondDeactivation?.updated_at.getTime()).to.equal(
            firstDeactivation?.updated_at.getTime(),
        );
    });

    it("revokes active sessions when a user's password changes", async () => {
        const user = await repository.create(input("password-change"));
        const tokenHash = randomBytes(32).toString("hex");
        const sessionId = await authRepository.createSession(
            user.id,
            tokenHash,
            new Date(Date.now() + 60 * 60 * 1000),
        );

        expect(sessionId).to.be.a("string");
        expect(await authRepository.findActiveSession(tokenHash)).not.to.equal(null);

        await repository.update(user.id, { password_hash: "new-scrypt-hash" });

        expect(await authRepository.findActiveSession(tokenHash)).to.equal(null);
    });

    it("revokes active sessions when a user is deactivated", async () => {
        const user = await repository.create(input("deactivate-session"));
        const tokenHash = randomBytes(32).toString("hex");
        const sessionId = await authRepository.createSession(
            user.id,
            tokenHash,
            new Date(Date.now() + 60 * 60 * 1000),
        );

        expect(sessionId).to.be.a("string");
        expect(await authRepository.findActiveSession(tokenHash)).not.to.equal(null);

        await repository.deactivate(user.id);

        expect(await authRepository.findActiveSession(tokenHash)).to.equal(null);
    });

    it("returns null for missing users", async () => {
        expect(await repository.findById("9223372036854775807")).to.equal(null);
        expect(await repository.update("9223372036854775807", { full_name: "Nobody" })).to.equal(
            null,
        );
        expect(await repository.deactivate("9223372036854775807")).to.equal(null);
    });
});
