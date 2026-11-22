import { Router } from "express";
import type { CateringOrdersController } from "@/controllers/catering-orders.controller.js";

/** Router factory keeps the read-only order collection independently testable. */
export function createCateringOrdersRouter(controller: CateringOrdersController): Router {
    const router = Router();
    router.get("/", controller.list);
    return router;
}
