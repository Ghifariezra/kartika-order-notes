import { expect } from "chai";
import { ValidationError } from "@/errors/http-error.js";
import type { AuthRepository } from "@/repositories/auth.repository.js";
import { AuthService } from "@/services/auth.service.js";
import { checkEmailDomain, type EmailDomainChecker } from "@/utils/email-domain.js";

const input = {
    full_name: "Test User",
    email: "test@example.test",
    password: "correct horse battery staple",
};

function makeRepository() {
    let created = 0;
    const repository: AuthRepository = {
        async createAccountWithSession(record, issueSession) {
            created += 1;
            const user = { id: "1", full_name: record.full_name, email: record.email };
            const issued = await issueSession(user);
            return {
                user,
                session_id: "1",
                access_token: issued.access_token,
                expires_at: issued.expires_at,
            };
        },
        async findCredentialsByEmail() {
            return null;
        },
        async createSession() {
            return null;
        },
        async findActiveSession() {
            return null;
        },
        async revokeSession() {
            return false;
        },
        async updatePasswordHash() {
            return false;
        },
    };
    return { repository, createdCount: () => created };
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
    try {
        await promise;
    } catch (error) {
        return error;
    }
    return undefined;
}

describe("AuthService.signUp email domain check", () => {
    it("menolak domain disposable tanpa membuat akun", async () => {
        const { repository, createdCount } = makeRepository();
        const checker: EmailDomainChecker = async () => "disposable";
        const service = new AuthService(repository, checker);

        const error = await rejection(service.signUp(input));

        expect(error).to.be.instanceOf(ValidationError);
        expect((error as ValidationError).details[0]?.field).to.equal("email");
        expect(createdCount()).to.equal(0);
    });

    it("menolak domain tanpa mail server tanpa membuat akun", async () => {
        const { repository, createdCount } = makeRepository();
        const service = new AuthService(repository, async () => "no_mail_server");

        const error = await rejection(service.signUp(input));

        expect(error).to.be.instanceOf(ValidationError);
        expect(createdCount()).to.equal(0);
    });

    it("membuat akun bila domain lolos dan mengirim email ke checker", async () => {
        const { repository, createdCount } = makeRepository();
        const seen: string[] = [];
        const service = new AuthService(repository, async (email) => {
            seen.push(email);
            return "ok";
        });

        const result = await service.signUp(input);

        expect(result.user.email).to.equal(input.email);
        expect(seen).to.deep.equal([input.email]);
        expect(createdCount()).to.equal(1);
    });
});

describe("checkEmailDomain", () => {
    it("menandai domain disposable tanpa query DNS", async () => {
        expect(await checkEmailDomain("a@mailinator.com")).to.equal("disposable");
    });
});
