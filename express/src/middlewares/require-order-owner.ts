import type { RequestHandler } from "express";
import { NotFoundError, UnauthorizedError } from "@/errors/http-error.js";
import type { OrderOwnershipRepository } from "@/repositories/order-ownership.repository.js";
import { orderIdParamsSchema } from "@/schemas/services/orders/shared.schema.js";
import type { AuthenticatedPrincipal } from "@/services/auth.service.js";
import { parseRequest } from "@/utils/parse-request.js";

/**
 * Must run after requireAuth. Lets the request through only if :orderId belongs to the caller.
 * Someone else's order and a missing order both return 404, so order IDs cannot be probed.
 */
export function requireOrderOwner(ownership: OrderOwnershipRepository): RequestHandler {
    return async (request, response, next) => {
        try {
            const principal = response.locals.auth as AuthenticatedPrincipal | undefined;
            if (!principal) {
                throw new UnauthorizedError(
                    "AUTHENTICATION_REQUIRED",
                    "Session atau Bearer token diperlukan",
                );
            }

            const { orderId } = parseRequest(orderIdParamsSchema, request.params);
            if (!(await ownership.isOwnedBy(orderId, principal.user.id))) {
                throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
            }
            next();
        } catch (error) {
            next(error);
        }
    };
}
