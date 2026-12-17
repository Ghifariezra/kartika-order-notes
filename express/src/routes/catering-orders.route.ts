import { type RequestHandler, Router } from "express";
import type { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import type { ParseChatController } from "@/controllers/parse-chat.controller.js";

export interface CateringOrdersRouterOptions {
    parseChatController?: ParseChatController;
    parseChatRateLimiter?: RequestHandler;
}

/** Router factory keeps the order collection independently testable. */
export function createCateringOrdersRouter(
    controller: CateringOrdersController,
    requireOrderOwner?: RequestHandler,
    options?: CateringOrdersRouterOptions,
): Router {
    const router = Router();
    router.get("/", controller.list);
    router.post("/", controller.create);
    if (options?.parseChatController) {
        router.post(
            "/parse-chat",
            ...(options.parseChatRateLimiter ? [options.parseChatRateLimiter] : []),
            options.parseChatController.parse,
        );
    }
    // Issue #14: pasang GET /recap DI SINI, sebelum route /:orderId.
    router.get("/:orderId", ...(requireOrderOwner ? [requireOrderOwner] : []), controller.getById);
    return router;
}
