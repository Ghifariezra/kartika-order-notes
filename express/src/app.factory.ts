import cors from "cors";
import type { Router } from "express";
import express from "express";
import morgan from "morgan";
import { errorHandler } from "@/middlewares/error-handler.js";
import { sendSuccess } from "@/utils/http-response.js";

export interface AppDependencies {
    orderServicesRouter: Router;
    checkDatabase: () => Promise<unknown>;
}

/** Application factory. Infrastructure and use-case instances are supplied by the composition root. */
export function createApp(dependencies: AppDependencies) {
    const app = express();

    if (process.env.NODE_ENV !== "test") {
        app.use(morgan("dev"));
    }

    app.use(cors());
    app.use(express.json({ limit: "100kb" }));

    // Lightweight health endpoint; it intentionally does not touch the database.
    app.get("/api/v1/health", (_request, response) => {
        sendSuccess(response, 200, { status: "ok" });
    });

    app.get("/api/v1/health/db", async (_request, response) => {
        await dependencies.checkDatabase();
        sendSuccess(response, 200, { database: "ok" });
    });

    app.use("/api/v1/orders/:orderId/services", dependencies.orderServicesRouter);
    app.use(errorHandler);

    return app;
}
