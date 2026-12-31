import { ServiceUnavailableError, TooManyRequestsError } from "@/errors/http-error.js";
import type { InternalParseChatRequest } from "@/schemas/services/chat/parse-chat.schema.js";

// Model AI gratis bisa butuh ~50 detik untuk chat panjang. Urutan batas waktu harus tetap:
// FastAPI -> OpenRouter (75 detik) < Express (85 detik) < frontend (95 detik).
const DEFAULT_AI_TIMEOUT_MS = 85_000;

export interface AiParserClient {
    parseOrderChat(input: InternalParseChatRequest): Promise<unknown>;
}

export interface HttpAiParserClientConfig {
    baseUrl: string;
    internalKey?: string;
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
}

/** HTTP adapter for the FastAPI chat-parser microservice. */
export class HttpAiParserClient implements AiParserClient {
    private readonly endpointUrl: string;
    private readonly internalKey: string;
    private readonly timeoutMs: number;
    private readonly fetchImpl: typeof fetch;

    constructor(config: HttpAiParserClientConfig) {
        const parsedBase = new URL(config.baseUrl);
        if (parsedBase.protocol !== "http:" && parsedBase.protocol !== "https:") {
            throw new Error("AI_SERVICE_URL harus menggunakan protokol http:// atau https://");
        }
        this.endpointUrl = `${config.baseUrl.replace(/\/+$/, "")}/api/v1/parse-order-chat`;
        this.internalKey = config.internalKey ?? "";
        this.timeoutMs = config.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
        this.fetchImpl = config.fetchImpl ?? globalThis.fetch;
    }

    async parseOrderChat(input: InternalParseChatRequest): Promise<unknown> {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

        const headers: Record<string, string> = {
            "Content-Type": "application/json",
            Accept: "application/json",
        };
        if (this.internalKey) {
            headers["X-Internal-Key"] = this.internalKey;
        }

        try {
            let response: Response;
            try {
                response = await this.fetchImpl(this.endpointUrl, {
                    method: "POST",
                    headers,
                    body: JSON.stringify(input),
                    redirect: "error",
                    signal: controller.signal,
                });
            } catch {
                throw new ServiceUnavailableError(
                    "AI_SERVICE_UNAVAILABLE",
                    "Layanan AI sedang tidak tersedia atau melewati batas waktu. Silakan isi formulir secara manual.",
                );
            }

            if (response.status === 429) {
                throw new TooManyRequestsError(
                    "AI_QUOTA_EXCEEDED",
                    "Kuota layanan AI sedang habis. Silakan isi formulir secara manual.",
                );
            }

            if (!response.ok) {
                throw new ServiceUnavailableError(
                    "AI_SERVICE_UNAVAILABLE",
                    "Layanan AI sedang tidak tersedia. Silakan isi formulir secara manual.",
                );
            }

            try {
                return (await response.json()) as unknown;
            } catch {
                throw new ServiceUnavailableError(
                    "AI_SERVICE_UNAVAILABLE",
                    controller.signal.aborted
                        ? "Layanan AI sedang tidak tersedia atau melewati batas waktu. Silakan isi formulir secara manual."
                        : "Respons layanan AI tidak valid. Silakan isi formulir secara manual.",
                );
            }
        } finally {
            clearTimeout(timeoutId);
        }
    }
}
