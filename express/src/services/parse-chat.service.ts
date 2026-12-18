import { ServiceUnavailableError } from "@/errors/http-error.js";
import type { AiParserClient } from "@/infrastructure/ai-parser.client.js";
import {
    type InternalParseChatRequest,
    type ParseChatRequest,
    type ParseChatResult,
    parseChatResultSchema,
} from "@/schemas/services/chat/parse-chat.schema.js";

export interface ParseChatUseCase {
    parse(input: ParseChatRequest): Promise<ParseChatResult>;
}

/** Mengembalikan tanggal hari ini dalam format YYYY-MM-DD pada zona Asia/Jakarta. */
export function getTodayJakartaIsoDate(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(now);
}

/** Application use case untuk memanggil layanan AI parser dan memvalidasi kontraknya. */
export class ParseChatService implements ParseChatUseCase {
    constructor(
        private readonly aiClient: AiParserClient,
        private readonly now: () => Date = () => new Date(),
    ) {}

    async parse(input: ParseChatRequest): Promise<ParseChatResult> {
        const internalInput: InternalParseChatRequest = {
            raw_chat: input.raw_chat,
            reference_date: input.reference_date ?? getTodayJakartaIsoDate(this.now()),
            ...(input.source_channel_hint
                ? { source_channel_hint: input.source_channel_hint }
                : {}),
        };

        const rawResponse = await this.aiClient.parseOrderChat(internalInput);
        const validated = parseChatResultSchema.safeParse(rawResponse);

        // Input kosong sudah ditolak 400 VALIDATION_ERROR sebelum mencapai layanan AI,
        // sehingga outcome `empty_input` atau payload tak sesuai kontrak dianggap 503.
        if (!validated.success || validated.data.outcome === "empty_input") {
            throw new ServiceUnavailableError(
                "AI_SERVICE_UNAVAILABLE",
                "Respons layanan AI tidak sesuai kontrak. Silakan isi formulir secara manual.",
            );
        }

        return validated.data;
    }
}
