import { expect } from "chai";
import { hashPassword, passwordHashNeedsUpgrade, verifyPassword } from "@/utils/password.js";

describe("password hashing", function () {
    this.timeout(15_000);

    it("uses unique salted Argon2id hashes and verifies the original passphrase", async () => {
        const password = "correct horse battery staple";
        const firstHash = await hashPassword(password);
        const secondHash = await hashPassword(password);

        expect(firstHash).not.to.equal(secondHash);
        expect(firstHash).to.match(/^\$argon2id\$/);
        expect(await verifyPassword(password, firstHash)).to.equal(true);
        expect(await verifyPassword("different passphrase", firstHash)).to.equal(false);
        expect(passwordHashNeedsUpgrade(firstHash)).to.equal(false);
    });

    it("marks legacy Scrypt hashes for upgrade and fails closed for malformed hashes", async () => {
        expect(passwordHashNeedsUpgrade("scrypt$32768$8$1$legacy$hash")).to.equal(true);
        expect(await verifyPassword("anything", "not-a-hash")).to.equal(false);
        expect(await verifyPassword("anything", "scrypt$1$1$1$bad$bad")).to.equal(false);
        expect(await verifyPassword("anything", "$argon2id$malformed")).to.equal(false);
    });
});
