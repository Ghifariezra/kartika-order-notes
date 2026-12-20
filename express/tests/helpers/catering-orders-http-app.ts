import type { RequestHandler } from "express";
import { Router } from "express";
import { createApp } from "@/app.factory.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import type {
    CateringOrderListResult,
    CateringOrderRecord,
} from "@/repositories/catering-orders.repository.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import type {
    CreateCateringOrderInput,
    ListCateringOrdersQuery,
    UpdateCateringOrderInput,
} from "@/schemas/services/orders/catering-orders.schema.js";
import type { AuthenticatedPrincipal } from "@/services/auth.service.js";
import type { CateringOrdersUseCase } from "@/services/catering-orders.service.js";

export interface RecordedCateringOrderCall {
    method: string;
    args: unknown[];
}

const principal: AuthenticatedPrincipal = {
    session_id: "10",
    user: { id: "1", full_name: "Test User", email: "test@example.test" },
    expires_at: new Date("2026-12-03T00:00:00.000Z"),
};
const injectPrincipal: RequestHandler = (_request, response, next) => {
    response.locals.auth = principal;
    next();
};

const sampleOrder: CateringOrderRecord = {
    id: "1",
    user_id: null,
    event_label: "Workshop",
    source_channel: "whatsapp",
    delivery_address: "Aula Contoh",
    total_amount: "500000",
    notes: null,
    created_at: new Date("2026-11-20T00:00:00.000Z"),
    updated_at: new Date("2026-11-20T00:00:00.000Z"),
    services: [],
};

const sampleResult: CateringOrderListResult = {
    items: [sampleOrder],
    pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
};

/** Exercises the real app/controller/router pipeline with a replaceable use-case boundary. */
export function createCateringOrdersHttpTestApp(overrides: Partial<CateringOrdersUseCase> = {}) {
    const calls: RecordedCateringOrderCall[] = [];
    const service: CateringOrdersUseCase = {
        list: async (query: ListCateringOrdersQuery, _ownerId: string) => {
            calls.push({ method: "list", args: [query] });
            return sampleResult;
        },
        create: async (input: CreateCateringOrderInput, ownerId: string) => {
            calls.push({ method: "create", args: [input, ownerId] });
            return { ...sampleOrder, id: "101", user_id: ownerId };
        },
        getById: async (orderId: string, ownerId: string) => {
            calls.push({ method: "getById", args: [orderId, ownerId] });
            return { ...sampleOrder, id: orderId, user_id: ownerId };
        },
        update: async (orderId: string, input: UpdateCateringOrderInput, ownerId: string) => {
            calls.push({ method: "update", args: [orderId, input, ownerId] });
            return {
                ...sampleOrder,
                id: orderId,
                user_id: ownerId,
                ...(input.event_label !== undefined ? { event_label: input.event_label } : {}),
                ...(input.source_channel !== undefined
                    ? { source_channel: input.source_channel }
                    : {}),
                ...(input.delivery_address !== undefined
                    ? { delivery_address: input.delivery_address }
                    : {}),
                ...(input.total_amount !== undefined
                    ? {
                          total_amount:
                              input.total_amount === null ? null : String(input.total_amount),
                      }
                    : {}),
                ...(input.notes !== undefined ? { notes: input.notes } : {}),
            };
        },
        delete: async (orderId: string, ownerId: string) => {
            calls.push({ method: "delete", args: [orderId, ownerId] });
        },
        ...overrides,
    };

    const guard: RequestHandler = (_req, _res, next) => next();

    const app = createApp({
        authRouter: Router(),
        usersRouter: Router(),
        cateringOrdersRouter: createCateringOrdersRouter(
            new CateringOrdersController(service),
            guard,
        ),
        orderServicesRouter: Router(),
        checkDatabase: async () => undefined,
        orderGuards: {
            requireAuth: injectPrincipal,
            requireOrderOwner: guard,
        },
    });

    return { app, calls };
}
