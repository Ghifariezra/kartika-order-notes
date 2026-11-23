import { expect } from "chai";
import { hashPassword, verifyPassword } from "@/utils/password.js";

describe("password hashing", function () {
    this.timeout(15_000);

    it("uses unique salted scrypt hashes and verifies the original passphrase", async () => {
        const password = "correct horse battery staple";
        const firstHash = await hashPassword(password);
        const secondHash = await hashPassword(password);

        expect(firstHash).not.to.equal(secondHash);
        expect(firstHash).to.match(/^scrypt\$32768\$8\$1\$/);
        expect(await verifyPassword(password, firstHash)).to.equal(true);
        expect(await verifyPassword("different passphrase", firstHash)).to.equal(false);
    });

    it("fails closed for malformed and unsupported hashes", async () => {
        expect(await verifyPassword("anything", "not-a-hash")).to.equal(false);
        expect(await verifyPassword("anything", "scrypt$1$1$1$bad$bad")).to.equal(false);
    });
});
