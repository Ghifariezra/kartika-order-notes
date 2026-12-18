import type { Request, Response } from "express";
import { UnauthorizedError } from "@/errors/http-error.js";
import { recapQuerySchema } from "@/schemas/services/orders/catering-orders.schema.js";
import type { AuthenticatedPrincipal } from "@/services/auth.service.js";
import type { OrderRecapUseCase } from "@/services/order-recap.service.js";
import { sendSuccess } from "@/utils/http-response.js";
import { parseRequest } from "@/utils/parse-request.js";

/** HTTP adapter for GET /api/v1/orders/recap. */
export class OrderRecapController {
    constructor(private readonly service: OrderRecapUseCase) {}

    readonly getRecap = async (request: Request, response: Response): Promise<void> => {
        const principal = response.locals.auth as AuthenticatedPrincipal | undefined;
        if (!principal) {
            throw new UnauthorizedError(
                "AUTHENTICATION_REQUIRED",
                "Session atau Bearer token diperlukan",
            );
        }

        const query = parseRequest(recapQuerySchema, request.query);
        const data = await this.service.getRecap(query, principal.user.id);
        sendSuccess(response, 200, data);
    };
}
