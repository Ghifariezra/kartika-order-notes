import { Router } from "express";
import { createApp } from "@/app.factory.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import type { CateringOrderListResult } from "@/repositories/catering-orders.repository.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import type { ListCateringOrdersQuery } from "@/schemas/services/orders/catering-orders.schema.js";
import type { CateringOrdersUseCase } from "@/services/catering-orders.service.js";

export interface RecordedCateringOrderCall {
    method: string;
    args: unknown[];
}

const sampleResult: CateringOrderListResult = {
    items: [
        {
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
        },
    ],
    pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
};

/** Exercises the real app/controller/router pipeline with a replaceable use-case boundary. */
export function createCateringOrdersHttpTestApp(overrides: Partial<CateringOrdersUseCase> = {}) {
    const calls: RecordedCateringOrderCall[] = [];
    const service: CateringOrdersUseCase = {
        list: async (query: ListCateringOrdersQuery) => {
            calls.push({ method: "list", args: [query] });
            return sampleResult;
        },
        ...overrides,
    };

    const app = createApp({
        authRouter: Router(),
        usersRouter: Router(),
        cateringOrdersRouter: createCateringOrdersRouter(new CateringOrdersController(service)),
        orderServicesRouter: Router(),
        checkDatabase: async () => undefined,
    });

    return { app, calls };
}
