import type { Request, Response } from "express";
import { UnauthorizedError } from "@/errors/http-error.js";
import {
    createCateringOrderSchema,
    listCateringOrdersQuerySchema,
    updateCateringOrderSchema,
} from "@/schemas/services/orders/catering-orders.schema.js";
import { orderIdParamsSchema } from "@/schemas/services/orders/shared.schema.js";
import type { AuthenticatedPrincipal } from "@/services/auth.service.js";
import type { CateringOrdersUseCase } from "@/services/catering-orders.service.js";
import { sendSuccess } from "@/utils/http-response.js";
import { parseRequest } from "@/utils/parse-request.js";

function requirePrincipal(response: Response): AuthenticatedPrincipal {
    const principal = response.locals.auth as AuthenticatedPrincipal | undefined;
    if (!principal) {
        throw new UnauthorizedError(
            "AUTHENTICATION_REQUIRED",
            "Session atau Bearer token diperlukan",
        );
    }
    return principal;
}

/** HTTP adapter for the catering-order collection. */
export class CateringOrdersController {
    constructor(private readonly service: CateringOrdersUseCase) {}

    readonly list = async (request: Request, response: Response): Promise<void> => {
        const principal = requirePrincipal(response);
        const query = parseRequest(listCateringOrdersQuerySchema, request.query);
        const data = await this.service.list(query, principal.user.id);
        sendSuccess(response, 200, data);
    };

    readonly create = async (request: Request, response: Response): Promise<void> => {
        const principal = requirePrincipal(response);
        // z.object membuang key tak dikenal, jadi user_id dari body tidak pernah lolos.
        // Pemilik selalu diambil dari sesi.
        const input = parseRequest(createCateringOrderSchema, request.body);
        const data = await this.service.create(input, principal.user.id);
        sendSuccess(response, 201, data);
    };

    readonly getById = async (request: Request, response: Response): Promise<void> => {
        const principal = requirePrincipal(response);
        const { orderId } = parseRequest(orderIdParamsSchema, request.params);
        const data = await this.service.getById(orderId, principal.user.id);
        sendSuccess(response, 200, data);
    };

    readonly update = async (request: Request, response: Response): Promise<void> => {
        const principal = requirePrincipal(response);
        const { orderId } = parseRequest(orderIdParamsSchema, request.params);
        const input = parseRequest(updateCateringOrderSchema, request.body);
        const data = await this.service.update(orderId, input, principal.user.id);
        sendSuccess(response, 200, data);
    };

    readonly delete = async (request: Request, response: Response): Promise<void> => {
        const principal = requirePrincipal(response);
        const { orderId } = parseRequest(orderIdParamsSchema, request.params);
        await this.service.delete(orderId, principal.user.id);
        sendSuccess(response, 200, { id: orderId, deleted: true });
    };
}
