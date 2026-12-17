import { type RequestHandler, Router } from "express";
import type { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import type { OrderRecapController } from "@/controllers/order-recap.controller.js";

export interface CateringOrdersRouterOptions {
    orderRecapController?: OrderRecapController;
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
    // Issue #8: pasang POST /parse-chat DI SINI, sebelum route /:orderId.
    router.get("/:orderId", ...(requireOrderOwner ? [requireOrderOwner] : []), controller.getById);
    return router;
}
