import { resolve4, resolveMx } from "node:dns/promises";
import { createRequire } from "node:module";

// "disposable-email-domains" hanya berisi JSON (array string) dan tidak punya type declarations,
// jadi dimuat lewat createRequire. Ini menghindari TS2307 dan aturan import JSON pada ESM.
const nodeRequire = createRequire(import.meta.url);
const disposableDomains = nodeRequire("disposable-email-domains") as string[];
const blockedDomains = new Set(disposableDomains);

const DNS_TIMEOUT_MS = 3000;
const MISSING_CODES = new Set(["ENOTFOUND", "ENODATA"]);

export type EmailDomainStatus = "ok" | "disposable" | "no_mail_server";
export type EmailDomainChecker = (email: string) => Promise<EmailDomainStatus>;

type LookupResult = "found" | "missing" | "unknown";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("DNS timeout")), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function lookup(query: Promise<unknown[]>): Promise<LookupResult> {
    try {
        const records = await withTimeout(query, DNS_TIMEOUT_MS);
        return records.length > 0 ? "found" : "missing";
    } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        // Hanya "domain tidak ada" yang dianggap gagal. Timeout/SERVFAIL bersifat sementara,
        // jadi signup tidak diblokir (fail-open).
        return code && MISSING_CODES.has(code) ? "missing" : "unknown";
    }
}

/**
 * Cek domain email: bukan disposable dan punya mail server (MX, fallback ke A record).
 * Ini TIDAK membuktikan alamat email-nya ada atau milik user; untuk itu perlu verifikasi token.
 */
export const checkEmailDomain: EmailDomainChecker = async (email) => {
    const domain = email.split("@").pop()?.trim().toLowerCase();
    if (!domain) return "no_mail_server";
    if (blockedDomains.has(domain)) return "disposable";

    if ((await lookup(resolveMx(domain))) !== "missing") return "ok";
    if ((await lookup(resolve4(domain))) !== "missing") return "ok";
    return "no_mail_server";
};
