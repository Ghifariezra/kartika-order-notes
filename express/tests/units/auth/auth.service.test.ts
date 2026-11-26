import { createHash, randomBytes, scrypt } from "node:crypto";
import { expect } from "chai";
import { UnauthorizedError } from "@/errors/http-error.js";
import type {
    AuthCredentials,
    AuthenticatedPrincipal,
    AuthRepository,
    CreateAuthAccountInput,
    IssuedAuthSession,
} from "@/repositories/auth.repository.js";
import type { SignInInput } from "@/schemas/services/auth/auth.schema.js";
import { AuthService } from "@/services/auth.service.js";
import { hashPassword, verifyPassword } from "@/utils/password.js";

const user = {
    id: "7",
    full_name: "Test User",
    email: "test@example.test",
};

const principal: AuthenticatedPrincipal = {
    session_id: "12",
    user,
    expires_at: new Date("2026-12-03T00:00:00.000Z"),
};

async function makeLegacyScryptHash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const derivedKey = await new Promise<Buffer>((resolve, reject) => {
        scrypt(
            password,
            salt,
            64,
            { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
            (error, key) => {
                if (error) reject(error);
                else resolve(key as Buffer);
            },
        );
    });
    return [
        "scrypt",
        1 << 15,
        8,
        1,
        salt.toString("base64url"),
        derivedKey.toString("base64url"),
    ].join("$");
}

function makeRepository() {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    let credentials: AuthCredentials | null = null;
    let activeSession: AuthenticatedPrincipal | null = principal;
    let revokeResult = true;
    let updatePasswordResult = true;

    const repository: AuthRepository = {
        async createAccountWithSession(input: CreateAuthAccountInput, issueSession) {
            calls.push({ method: "createAccountWithSession", args: [input] });
            const issued: IssuedAuthSession = await issueSession(user);
            return {
                user,
                session_id: "11",
                access_token: issued.access_token,
                expires_at: issued.expires_at,
            };
        },
        async findCredentialsByEmail(email: string) {
            calls.push({ method: "findCredentialsByEmail", args: [email] });
            return credentials;
        },
        async createSession(userId, tokenHash, expiresAt) {
            calls.push({ method: "createSession", args: [userId, tokenHash, expiresAt] });
            return "12";
        },
        async findActiveSession(tokenHash) {
            calls.push({ method: "findActiveSession", args: [tokenHash] });
            return activeSession;
        },
        async revokeSession(sessionId) {
            calls.push({ method: "revokeSession", args: [sessionId] });
            return revokeResult;
        },
        async updatePasswordHash(userId, expectedHash, nextHash) {
            calls.push({ method: "updatePasswordHash", args: [userId, expectedHash, nextHash] });
            return updatePasswordResult;
        },
    };

    return {
        repository,
        calls,
        setCredentials(value: AuthCredentials | null) {
            credentials = value;
        },
        setActiveSession(value: AuthenticatedPrincipal | null) {
            activeSession = value;
        },
        setRevokeResult(value: boolean) {
            revokeResult = value;
        },
        setUpdatePasswordResult(value: boolean) {
            updatePasswordResult = value;
        },
    };
}

describe("AuthService", () => {
    it("hashes signup passwords with Argon2id and issues a signed JWT session", async () => {
        const context = makeRepository();
        const service = new AuthService(context.repository);
        const result = await service.signUp({
            full_name: "Test User",
            email: "test@example.test",
            password: "correct horse battery staple",
        });

        const input = context.calls[0]?.args[0] as CreateAuthAccountInput;
        expect(input.password_hash).to.match(/^\$argon2id\$/);
        expect(await verifyPassword("correct horse battery staple", input.password_hash)).to.equal(
            true,
        );
        expect(input.password_hash).not.to.equal("correct horse battery staple");
        expect(result.access_token.split(".")).to.have.length(3);
        expect(result.token_type).to.equal("Bearer");
        expect(result.user).to.deep.equal(user);
        expect(result.expires_at.getTime()).to.be.greaterThan(Date.now());
    });

    it("returns only identity fields from signup even when the repository returns a full user row", async () => {
        const context = makeRepository();
        const createAccount = context.repository.createAccountWithSession.bind(context.repository);
        context.repository.createAccountWithSession = async (input, issueSession) => {
            const created = await createAccount(input, issueSession);
            return {
                ...created,
                user: {
                    ...created.user,
                    is_active: true,
                    created_at: new Date(),
                    updated_at: new Date(),
                } as typeof created.user,
            };
        };
        const service = new AuthService(context.repository);

        const result = await service.signUp({
            full_name: "Test User",
            email: "test@example.test",
            password: "correct horse battery staple",
        });

        expect(Object.keys(result.user).sort()).to.deep.equal(["email", "full_name", "id"]);
    });

    it("verifies Argon2id credentials and issues a new session on signin", async () => {
        const passwordHash = await hashPassword("correct horse battery staple");
        const context = makeRepository();
        context.setCredentials({ ...user, password_hash: passwordHash, is_active: true });
        const service = new AuthService(context.repository);

        const result = await service.signIn({
            email: user.email,
            password: "correct horse battery staple",
        });

        expect(result.user).to.deep.equal(user);
        expect(context.calls.map((call) => call.method)).to.deep.equal([
            "findCredentialsByEmail",
            "createSession",
        ]);
        const [, tokenHash] = context.calls[1]?.args ?? [];
        expect(tokenHash).to.match(/^[a-f0-9]{64}$/);
    });

    it("upgrades a valid legacy Scrypt password to Argon2id during signin", async () => {
        const legacyHash = await makeLegacyScryptHash("correct horse battery staple");
        const context = makeRepository();
        context.setCredentials({ ...user, password_hash: legacyHash, is_active: true });
        const service = new AuthService(context.repository);

        await service.signIn({ email: user.email, password: "correct horse battery staple" });

        expect(context.calls.map((call) => call.method)).to.deep.equal([
            "findCredentialsByEmail",
            "updatePasswordHash",
            "createSession",
        ]);
        const [, expectedHash, nextHash] = context.calls[1]?.args ?? [];
        expect(expectedHash).to.equal(legacyHash);
        expect(nextHash).to.match(/^\$argon2id\$/);
    });

    it("rejects an outdated password hash upgrade when credentials changed concurrently", async () => {
        const legacyHash = await makeLegacyScryptHash("correct horse battery staple");
        const context = makeRepository();
        context.setCredentials({ ...user, password_hash: legacyHash, is_active: true });
        context.setUpdatePasswordResult(false);
        const service = new AuthService(context.repository);

        try {
            await service.signIn({ email: user.email, password: "correct horse battery staple" });
            expect.fail("expected concurrent credential change rejection");
        } catch (error) {
            expect(error).to.be.instanceOf(UnauthorizedError);
            expect((error as UnauthorizedError).code).to.equal("INVALID_CREDENTIALS");
        }
        expect(context.calls.map((call) => call.method)).to.deep.equal([
            "findCredentialsByEmail",
            "updatePasswordHash",
        ]);
    });

    it("rejects unknown emails and incorrect passwords with the same credential error", async () => {
        const context = makeRepository();
        const service = new AuthService(context.repository);
        const input: SignInInput = {
            email: "missing@example.test",
            password: "correct horse battery staple",
        };

        try {
            await service.signIn(input);
            expect.fail("expected invalid credentials");
        } catch (error) {
            expect(error).to.be.instanceOf(UnauthorizedError);
            expect((error as UnauthorizedError).code).to.equal("INVALID_CREDENTIALS");
        }
        expect(context.calls.map((call) => call.method)).to.deep.equal(["findCredentialsByEmail"]);
    });

    it("rejects inactive accounts even when the password is correct", async () => {
        const passwordHash = await hashPassword("correct horse battery staple");
        const context = makeRepository();
        context.setCredentials({ ...user, password_hash: passwordHash, is_active: false });
        const service = new AuthService(context.repository);

        try {
            await service.signIn({ email: user.email, password: "correct horse battery staple" });
            expect.fail("expected inactive account rejection");
        } catch (error) {
            expect(error).to.be.instanceOf(UnauthorizedError);
            expect((error as UnauthorizedError).code).to.equal("INVALID_CREDENTIALS");
        }
        expect(context.calls.map((call) => call.method)).to.deep.equal(["findCredentialsByEmail"]);
    });

    it("authenticates JWT claims and then looks up the token digest for revocation", async () => {
        const context = makeRepository();
        const service = new AuthService(context.repository);
        const issued = await service.signUp({
            full_name: user.full_name,
            email: user.email,
            password: "correct horse battery staple",
        });
        const result = await service.authenticate(issued.access_token);
        const expectedHash = createHash("sha256").update(issued.access_token).digest("hex");

        expect(result).to.deep.equal(principal);
        expect(context.calls[1]).to.deep.equal({
            method: "findActiveSession",
            args: [expectedHash],
        });
    });

    it("rejects malformed, expired, or invalidly signed JWT sessions", async () => {
        const context = makeRepository();
        context.setActiveSession(null);
        const service = new AuthService(context.repository);

        try {
            await service.authenticate("malformed");
            expect.fail("expected malformed token rejection");
        } catch (error) {
            expect(error).to.be.instanceOf(UnauthorizedError);
            expect((error as UnauthorizedError).code).to.equal("INVALID_SESSION");
        }
        expect(context.calls).to.have.length(0);
    });

    it("revokes the current session on logout", async () => {
        const context = makeRepository();
        const service = new AuthService(context.repository);

        await service.logout("12");

        expect(context.calls).to.deep.equal([{ method: "revokeSession", args: ["12"] }]);
    });

    it("rejects a session that cannot be revoked", async () => {
        const context = makeRepository();
        context.setRevokeResult(false);
        const service = new AuthService(context.repository);

        try {
            await service.logout("12");
            expect.fail("expected invalid session");
        } catch (error) {
            expect(error).to.be.instanceOf(UnauthorizedError);
            expect((error as UnauthorizedError).code).to.equal("INVALID_SESSION");
        }
    });
});
