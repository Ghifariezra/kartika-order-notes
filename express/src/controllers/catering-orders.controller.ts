import type { Request, Response } from "express";
import { UnauthorizedError } from "@/errors/http-error.js";
import { listCateringOrdersQuerySchema } from "@/schemas/services/orders/catering-orders.schema.js";
import type { AuthenticatedPrincipal } from "@/services/auth.service.js";
import type { CateringOrdersUseCase } from "@/services/catering-orders.service.js";
import { sendSuccess } from "@/utils/http-response.js";
import { parseRequest } from "@/utils/parse-request.js";

/** HTTP adapter for the read-only catering-order collection. */
export class CateringOrdersController {
    constructor(private readonly service: CateringOrdersUseCase) {}

    readonly list = async (request: Request, response: Response): Promise<void> => {
        const principal = response.locals.auth as AuthenticatedPrincipal | undefined;
        if (!principal) {
            throw new UnauthorizedError(
                "AUTHENTICATION_REQUIRED",
                "Session atau Bearer token diperlukan",
            );
        }
        const query = parseRequest(listCateringOrdersQuerySchema, request.query);
        const data = await this.service.list(query, principal.user.id);
        sendSuccess(response, 200, data);
    };
}
