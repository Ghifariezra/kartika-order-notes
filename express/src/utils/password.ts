import { scrypt, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";

const ARGON2_OPTIONS = {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
    hashLength: 32,
    saltLength: 16,
} as const;

// Retained only to verify hashes created by the previous Scrypt implementation.
const SCRYPT_COST = 1 << 15;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_LENGTH = 16;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;

function deriveScryptKey(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        scrypt(
            password,
            salt,
            SCRYPT_KEY_LENGTH,
            {
                N: SCRYPT_COST,
                r: SCRYPT_BLOCK_SIZE,
                p: SCRYPT_PARALLELIZATION,
                maxmem: SCRYPT_MAX_MEMORY,
            },
            (error, derivedKey) => {
                if (error) {
                    reject(error);
                    return;
                }
                resolve(derivedKey as Buffer);
            },
        );
    });
}

/** Hash all new passwords with Argon2id using an explicit, upgradeable profile. */
export async function hashPassword(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
}

/** Verify current Argon2id hashes and legacy Scrypt hashes during the migration window. */
export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
    if (encodedHash.startsWith("$argon2id$")) {
        try {
            return await argon2.verify(encodedHash, password);
        } catch {
            return false;
        }
    }

    const parts = encodedHash.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;

    const [, cost, blockSize, parallelization, encodedSalt, encodedKey] = parts;
    if (
        Number(cost) !== SCRYPT_COST ||
        Number(blockSize) !== SCRYPT_BLOCK_SIZE ||
        Number(parallelization) !== SCRYPT_PARALLELIZATION
    ) {
        return false;
    }

    try {
        const salt = Buffer.from(encodedSalt ?? "", "base64url");
        const expectedKey = Buffer.from(encodedKey ?? "", "base64url");
        if (salt.length !== SCRYPT_SALT_LENGTH || expectedKey.length !== SCRYPT_KEY_LENGTH) {
            return false;
        }

        const actualKey = await deriveScryptKey(password, salt);
        return timingSafeEqual(actualKey, expectedKey);
    } catch {
        return false;
    }
}

/** Tell the signin flow to replace legacy hashes or Argon2id hashes with weaker parameters. */
export function passwordHashNeedsUpgrade(encodedHash: string): boolean {
    if (!encodedHash.startsWith("$argon2id$")) return true;

    try {
        return argon2.needsRehash(encodedHash, {
            memoryCost: ARGON2_OPTIONS.memoryCost,
            timeCost: ARGON2_OPTIONS.timeCost,
            parallelism: ARGON2_OPTIONS.parallelism,
        });
    } catch {
        return true;
    }
}
