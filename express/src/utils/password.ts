import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT_COST = 1 << 15;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const MAX_MEMORY = 64 * 1024 * 1024;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        scrypt(
            password,
            salt,
            KEY_LENGTH,
            {
                N: SCRYPT_COST,
                r: SCRYPT_BLOCK_SIZE,
                p: SCRYPT_PARALLELIZATION,
                maxmem: MAX_MEMORY,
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

/** Hash a password with a unique random salt. Never persist or return the raw password. */
export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(SALT_LENGTH);
    const derivedKey = await deriveKey(password, salt);

    return [
        "scrypt",
        SCRYPT_COST,
        SCRYPT_BLOCK_SIZE,
        SCRYPT_PARALLELIZATION,
        salt.toString("base64url"),
        derivedKey.toString("base64url"),
    ].join("$");
}

/** Verify the exact scrypt format generated above; malformed or unsupported hashes fail closed. */
export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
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
        if (salt.length !== SALT_LENGTH || expectedKey.length !== KEY_LENGTH) return false;

        const actualKey = await deriveKey(password, salt);
        return timingSafeEqual(actualKey, expectedKey);
    } catch {
        return false;
    }
}
