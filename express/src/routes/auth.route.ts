import { Router } from "express";
import type { AuthController } from "@/controllers/auth.controller.js";
import { requireAuth } from "@/middlewares/require-auth.js";
import { requireTrustedOrigin } from "@/middlewares/require-trusted-origin.js";
import type { AuthUseCase } from "@/services/auth.service.js";

/** Public signup/signin routes plus a session-authenticated logout route. */
export function createAuthRouter(controller: AuthController, service: AuthUseCase): Router {
    const router = Router();

    router.use(requireTrustedOrigin());
    router.post("/signup", controller.signUp);
    router.post("/signin", controller.signIn);
    router.post("/login", controller.signIn);
    router.get("/me", requireAuth(service), controller.me);
    router.post("/logout", requireAuth(service), controller.logout);

    return router;
}
