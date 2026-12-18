import { type RequestHandler, Router } from "express";
import type { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import type { OrderRecapController } from "@/controllers/order-recap.controller.js";
import type { ParseChatController } from "@/controllers/parse-chat.controller.js";

export interface CateringOrdersRouterOptions {
    orderRecapController?: OrderRecapController;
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
    if (options?.orderRecapController) {
        router.get("/recap", options.orderRecapController.getRecap);
    }
    if (options?.parseChatController) {
        router.post(
            "/parse-chat",
            ...(options.parseChatRateLimiter ? [options.parseChatRateLimiter] : []),
            options.parseChatController.parse,
        );
    }
    router.get("/:orderId", ...(requireOrderOwner ? [requireOrderOwner] : []), controller.getById);
    router.patch("/:orderId", ...(requireOrderOwner ? [requireOrderOwner] : []), controller.update);
    router.delete(
        "/:orderId",
        ...(requireOrderOwner ? [requireOrderOwner] : []),
        controller.delete,
    );
    router.patch("/:orderId", ...(requireOrderOwner ? [requireOrderOwner] : []), controller.update);
    router.delete("/:orderId", ...(requireOrderOwner ? [requireOrderOwner] : []), controller.delete);
    return router;
}
