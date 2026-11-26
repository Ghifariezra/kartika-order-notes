import { randomBytes } from "node:crypto";
import { cleanupUsersByPrefix, testLabel } from "@tests/helpers/db.js";
import { expect } from "chai";
import { pool, query } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgAuthRepository } from "@/repositories/auth.repository.js";

const prefix = testLabel();
const repository = new PgAuthRepository(new PostgresDatabase(pool));

function accountInput(suffix: string) {
    return {
        full_name: `Auth Test ${suffix}`,
        email: `${prefix}+${suffix}@example.test`,
        password_hash: "$argon2id$integration-test-hash",
    };
}

async function createAccount(input: ReturnType<typeof accountInput>) {
    const accessToken = randomBytes(32).toString("base64url");
    const tokenHash = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    const created = await repository.createAccountWithSession(input, async () => ({
        access_token: accessToken,
        token_hash: tokenHash,
        expires_at: expiresAt,
    }));
    return { created, accessToken, tokenHash, expiresAt };
}

describe("PgAuthRepository (PostgreSQL integration)", function () {
    this.timeout(60_000);

    after(async () => {
        await cleanupUsersByPrefix(prefix);
    });

    it("creates an account and its session in one transaction", async () => {
        const input = accountInput("signup");
        const { created, tokenHash } = await createAccount(input);

        expect(created.user.email).to.equal(input.email);
        expect(created.user.full_name).to.equal(input.full_name);
        expect(created.session_id).to.be.a("string");

        const credentials = await repository.findCredentialsByEmail(input.email);
        expect(credentials?.password_hash).to.equal(input.password_hash);
        expect(credentials?.is_active).to.equal(true);

        const session = await repository.findActiveSession(tokenHash);
        expect(session?.session_id).to.equal(created.session_id);
        expect(session?.user.id).to.equal(created.user.id);
    });

    it("stores only a token digest and revokes the corresponding session", async () => {
        const input = accountInput("logout");
        const { created, tokenHash } = await createAccount(input);

        const { rows } = await query<{ token_hash: string }>(
            "SELECT token_hash FROM auth_sessions WHERE id = $1",
            [created.session_id],
        );
        expect(rows[0]?.token_hash).to.equal(tokenHash);

        expect(await repository.revokeSession(created.session_id)).to.equal(true);
        expect(await repository.findActiveSession(tokenHash)).to.equal(null);
        expect(await repository.revokeSession(created.session_id)).to.equal(false);
    });

    it("does not authenticate expired sessions or sessions belonging to inactive users", async () => {
        const expired = accountInput("expired");
        const expiredAccount = await createAccount(expired);
        await query(
            `UPDATE auth_sessions
             SET created_at = CURRENT_TIMESTAMP - INTERVAL '2 minutes',
                 expires_at = CURRENT_TIMESTAMP - INTERVAL '1 minute'
             WHERE id = $1`,
            [expiredAccount.created.session_id],
        );
        expect(await repository.findActiveSession(expiredAccount.tokenHash)).to.equal(null);

        const inactive = accountInput("inactive");
        const inactiveAccount = await createAccount(inactive);
        await query("UPDATE users SET is_active = FALSE WHERE id = $1", [
            inactiveAccount.created.user.id,
        ]);
        expect(await repository.findActiveSession(inactiveAccount.tokenHash)).to.equal(null);
    });

    it("prevents a new session for an inactive account", async () => {
        const input = accountInput("no-new-session");
        const created = await createAccount(input);
        await query("UPDATE users SET is_active = FALSE WHERE id = $1", [created.created.user.id]);

        expect(
            await repository.createSession(
                created.created.user.id,
                randomBytes(32).toString("hex"),
                new Date(Date.now() + 60 * 60 * 1000),
            ),
        ).to.equal(null);
    });

    it("upgrades a password hash atomically and revokes all existing sessions", async () => {
        const input = accountInput("password-upgrade");
        const created = await createAccount(input);
        const nextHash = "$argon2id$upgraded-test-hash";

        expect(
            await repository.updatePasswordHash(
                created.created.user.id,
                input.password_hash,
                nextHash,
            ),
        ).to.equal(true);
        expect(
            await repository.updatePasswordHash(
                created.created.user.id,
                input.password_hash,
                "other",
            ),
        ).to.equal(false);

        const credentials = await repository.findCredentialsByEmail(input.email);
        expect(credentials?.password_hash).to.equal(nextHash);
        expect(await repository.findActiveSession(created.tokenHash)).to.equal(null);
    });

    it("maps duplicate signup emails to USER_EMAIL_EXISTS", async () => {
        const input = accountInput("duplicate");
        await createAccount(input);

        try {
            await createAccount({ ...accountInput("duplicate-second"), email: input.email });
            expect.fail("expected duplicate email conflict");
        } catch (error) {
            expect((error as Error & { code?: string }).code).to.equal("USER_EMAIL_EXISTS");
        }
    });
});
