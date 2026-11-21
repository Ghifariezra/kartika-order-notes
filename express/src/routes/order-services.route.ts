import { Router } from "express";
import type { OrderServicesController } from "@/controllers/order-services.controller.js";

/** Router factory keeps controller dependencies explicit and supports isolated route tests. */
export function createOrderServicesRouter(controller: OrderServicesController): Router {
    const router = Router({ mergeParams: true });

    router.get("/", controller.list);
    router.post("/", controller.create);
    router.get("/:serviceId", controller.get);
    router.patch("/:serviceId", controller.update);
    router.delete("/:serviceId", controller.delete);

    return router;
}
