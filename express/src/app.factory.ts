import cors from "cors";
import express, { type Router } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { errorHandler } from "@/middlewares/error-handler.js";
import { sendError, sendSuccess } from "@/utils/http-response.js";
import { getAllowedOrigins } from "./utils/allowed-origins.js";

export interface AppDependencies {
    usersRouter: Router;
    cateringOrdersRouter: Router;
    orderServicesRouter: Router;
    checkDatabase: () => Promise<unknown>;
}

/** Application factory. Infrastructure and use-case instances are supplied by the composition root. */
export function createApp(dependencies: AppDependencies) {
    const app = express();
    const allowedOrigins = getAllowedOrigins();

    if (process.env.NODE_ENV !== "test") {
        app.use(morgan("dev"));
    }

    app.use(helmet());
    app.use(
        cors({
            origin: (origin, callback) => {
                // Requests without an Origin header (e.g. server-to-server/CLI) are not browser CORS requests.
                callback(null, origin === undefined || allowedOrigins.has(origin));
            },
            methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
            allowedHeaders: ["Content-Type", "Authorization"],
            maxAge: 86_400,
            optionsSuccessStatus: 204,
        }),
    );
    app.use(express.json({ limit: "100kb" }));

    // Lightweight health endpoint; it intentionally does not touch the database.
    app.get("/api/v1/health", (_request, response) => {
        sendSuccess(response, 200, { status: "ok" });
    });

    app.get("/api/v1/health/db", async (_request, response) => {
        await dependencies.checkDatabase();
        sendSuccess(response, 200, { database: "ok" });
    });

    // Order data is not exposed until authentication and ownership checks are implemented.
    // Test mode uses the isolated .env.test database for API and repository tests.
    if (process.env.NODE_ENV === "test") {
        app.use("/api/v1/users", dependencies.usersRouter);
        app.use("/api/v1/orders", dependencies.cateringOrdersRouter);
        app.use("/api/v1/orders/:orderId/services", dependencies.orderServicesRouter);
    } else {
        app.use("/api/v1/users", (_request, response) => {
            sendError(
                response,
                403,
                "USERS_API_DISABLED",
                "Users API dinonaktifkan sampai autentikasi tersedia.",
            );
        });
        app.get("/api/v1/orders", (_request, response) => {
            sendError(
                response,
                403,
                "ORDERS_READ_DISABLED",
                "Order API dinonaktifkan sampai autentikasi tersedia.",
            );
        });
        app.use("/api/v1/orders/:orderId/services", (_request, response) => {
            sendError(
                response,
                403,
                "ORDER_SERVICES_DISABLED",
                "Order Services API dinonaktifkan sampai autentikasi tersedia.",
            );
        });
    }

    app.use(errorHandler);

    return app;
}
