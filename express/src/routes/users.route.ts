import { Router } from "express";
import type { UsersController } from "@/controllers/users.controller.js";

/** Users route factory keeps the HTTP surface independently testable. */
export function createUsersRouter(controller: UsersController): Router {
    const router = Router();

    router.get("/", controller.list);
    router.post("/", controller.create);
    router.get("/:userId", controller.get);
    router.patch("/:userId", controller.update);
    router.delete("/:userId", controller.deactivate);

    return router;
}
