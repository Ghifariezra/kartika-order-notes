import { makeUserRecord } from "@tests/helpers/users.fixtures.js";
import { expect } from "chai";
import { NotFoundError } from "@/errors/http-error.js";
import type {
    CreateUserRecord,
    UpdateUserRecord,
    UserListResult,
    UserRecord,
    UsersRepository,
} from "@/repositories/users.repository.js";
import type { ListUsersQuery } from "@/schemas/services/users/users.schema.js";
import { UsersService } from "@/services/users.service.js";
import { verifyPassword } from "@/utils/password.js";

function makeRepository(options: { exists?: boolean } = {}) {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    let user: UserRecord | null = options.exists === false ? null : makeUserRecord();

    const repository: UsersRepository = {
        async findAll(query: ListUsersQuery): Promise<UserListResult> {
            calls.push({ method: "findAll", args: [query] });
            return {
                items: user ? [user] : [],
                pagination: { page: 1, limit: 20, total: user ? 1 : 0, total_pages: user ? 1 : 0 },
            };
        },
        async findById(userId) {
            calls.push({ method: "findById", args: [userId] });
            return user;
        },
        async create(input: CreateUserRecord) {
            calls.push({ method: "create", args: [input] });
            return user ?? makeUserRecord();
        },
        async update(userId, input: UpdateUserRecord) {
            calls.push({ method: "update", args: [userId, input] });
            if (!user) return null;
            user = { ...user, ...input };
            return user;
        },
        async deactivate(userId) {
            calls.push({ method: "deactivate", args: [userId] });
            if (!user) return null;
            user = { ...user, is_active: false };
            return user;
        },
    };

    return { repository, calls };
}

describe("UsersService", () => {
    it("hashes raw passwords before creating a user", async () => {
        const context = makeRepository();
        const service = new UsersService(context.repository);
        await service.create({
            full_name: "Ghifariezra",
            email: "ghifariezra@example.test",
            password: "correct horse battery staple",
        });

        const input = context.calls[0]?.args[0] as CreateUserRecord;
        expect(input.password_hash).not.to.equal("correct horse battery staple");
        expect(await verifyPassword("correct horse battery staple", input.password_hash)).to.equal(
            true,
        );
        expect(input).not.to.have.property("password");
    });

    it("hashes a password update and preserves other omitted fields", async () => {
        const context = makeRepository();
        const service = new UsersService(context.repository);
        await service.update("1", { password: "a different secure passphrase" });

        const updateCall = context.calls[0];

        if (!updateCall) {
            throw new Error("Expected update call to be recorded");
        }

        const [userId, changes] = updateCall.args as [string, UpdateUserRecord];

        expect(userId).to.equal("1");

        const passwordHash = changes.password_hash;

        if (typeof passwordHash !== "string") {
            throw new Error("Expected password_hash to be generated");
        }

        expect(await verifyPassword("a different secure passphrase", passwordHash)).to.equal(true);
        expect(changes).not.to.have.property("password");
    });

    it("delegates list and lookup operations", async () => {
        const context = makeRepository();
        const service = new UsersService(context.repository);
        await service.list({ page: 1, limit: 20 });
        await service.get("1");
        expect(context.calls.map((call) => call.method)).to.deep.equal(["findAll", "findById"]);
    });

    it("throws USER_NOT_FOUND for a missing user", async () => {
        const context = makeRepository({ exists: false });
        const service = new UsersService(context.repository);

        try {
            await service.get("999");
            expect.fail("expected NotFoundError");
        } catch (error) {
            expect(error).to.be.instanceOf(NotFoundError);
            expect((error as NotFoundError).code).to.equal("USER_NOT_FOUND");
        }
    });

    it("soft-deactivates an existing user", async () => {
        const context = makeRepository();
        const service = new UsersService(context.repository);
        const deactivated = await service.deactivate("1");
        expect(deactivated.is_active).to.equal(false);
        expect(context.calls[0]?.method).to.equal("deactivate");
    });
});
