import type { Request, Response } from "express";
import { UnauthorizedError } from "@/errors/http-error.js";
import { parseChatRequestSchema } from "@/schemas/services/chat/parse-chat.schema.js";
import type { AuthenticatedPrincipal } from "@/services/auth.service.js";
import type { ParseChatUseCase } from "@/services/parse-chat.service.js";
import { sendSuccess } from "@/utils/http-response.js";
import { parseRequest } from "@/utils/parse-request.js";

/** HTTP adapter for POST /api/v1/orders/parse-chat. */
export class ParseChatController {
    constructor(private readonly service: ParseChatUseCase) {}

    readonly parse = async (request: Request, response: Response): Promise<void> => {
        const principal = response.locals.auth as AuthenticatedPrincipal | undefined;
        if (!principal) {
            throw new UnauthorizedError(
                "AUTHENTICATION_REQUIRED",
                "Session atau Bearer token diperlukan",
            );
        }

        const input = parseRequest(parseChatRequestSchema, request.body);
        const data = await this.service.parse(input);
        sendSuccess(response, 200, data);
    };
}
