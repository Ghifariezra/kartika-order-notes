import { Router } from "express";
import type { CateringOrdersController } from "@/controllers/catering-orders.controller.js";

/** Router factory keeps the order collection independently testable. */
export function createCateringOrdersRouter(controller: CateringOrdersController): Router {
    const router = Router();
    router.get("/", controller.list);
    router.post("/", controller.create);
    // Issue #14 dan #8: pasang GET /recap dan POST /parse-chat DI SINI, sebelum route /:orderId.
    return router;
}
