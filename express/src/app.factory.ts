import cookieSession from "cookie-session";
import cors from "cors";
import express, { type RequestHandler, type Router } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { AUTH_COOKIE_NAME, AUTH_SESSION_TTL_MS, getAuthConfig } from "@/configs/auth.config.js";
import { errorHandler } from "@/middlewares/error-handler.js";
import { createGlobalRateLimiter } from "@/middlewares/rate-limit.js";
import { sendError, sendSuccess } from "@/utils/http-response.js";
import { getAllowedOrigins } from "./utils/allowed-origins.js";

export interface OrderRouteGuards {
    requireAuth: RequestHandler;
    requireOrderOwner: RequestHandler;
}

export interface AppDependencies {
    authRouter: Router;
    usersRouter: Router;
    cateringOrdersRouter: Router;
    orderServicesRouter: Router;
    checkDatabase: () => Promise<unknown>;
    orderGuards?: OrderRouteGuards;
}

/** Application factory. Infrastructure and use-case instances are supplied by the composition root. */
export function createApp(dependencies: AppDependencies) {
    const app = express();
    const allowedOrigins = getAllowedOrigins();
    const authConfig = getAuthConfig();
    const isProduction = process.env.NODE_ENV === "production";

    // Render and similar platforms terminate TLS at a trusted reverse proxy.
    if (isProduction) app.set("trust proxy", 1);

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
            credentials: true,
            methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
            allowedHeaders: ["Content-Type", "Authorization"],
            maxAge: 86_400,
            optionsSuccessStatus: 204,
        }),
    );
    app.use("/api/v1", createGlobalRateLimiter());
    app.use(
        cookieSession({
            name: AUTH_COOKIE_NAME,
            keys: authConfig.cookieSessionKeys,
            maxAge: AUTH_SESSION_TTL_MS,
            httpOnly: true,
            secure: authConfig.cookieSecure,
            sameSite: authConfig.cookieSameSite,
            path: "/",
            signed: true,
            overwrite: true,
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

    // Signup/signin issue signed cookie sessions; Bearer JWTs remain supported for API clients.
    app.use("/api/v1/auth", dependencies.authRouter);

    // Order data is protected by authentication + ownership checks when guards are supplied
    // (the production composition root always supplies them).
    const guards = dependencies.orderGuards;
    if (guards) {
        app.use(
            "/api/v1/orders/:orderId/services",
            guards.requireAuth,
            guards.requireOrderOwner,
            dependencies.orderServicesRouter,
        );
        app.use("/api/v1/orders", guards.requireAuth, dependencies.cateringOrdersRouter);
    }

    // The Users API has no roles yet, so it stays closed unless explicitly opened outside production.
    // Without guards, order routes follow the same rule (only used by isolated tests).
    const openApi =
        process.env.NODE_ENV === "test" ||
        (process.env.NODE_ENV !== "production" && process.env.ENABLE_OPEN_API === "true");

    if (openApi && process.env.NODE_ENV !== "test") {
        console.warn("[security] ENABLE_OPEN_API=true: Users API terbuka tanpa autentikasi.");
    }

    if (openApi) {
        app.use("/api/v1/users", dependencies.usersRouter);
        if (!guards) {
            app.use("/api/v1/orders", dependencies.cateringOrdersRouter);
            app.use("/api/v1/orders/:orderId/services", dependencies.orderServicesRouter);
        }
    } else {
        app.use("/api/v1/users", (_request, response) => {
            sendError(
                response,
                403,
                "USERS_API_DISABLED",
                "Users API dinonaktifkan sampai autentikasi tersedia.",
            );
        });
        if (!guards) {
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
    }

    app.use(errorHandler);

    return app;
}
