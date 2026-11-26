import { Router } from "express";
import { createApp } from "@/app.factory.js";
import { OrderServicesController } from "@/controllers/order-services.controller.js";
import { createOrderServicesRouter } from "@/routes/order-services.route.js";
import type { OrderServicesUseCase } from "@/services/order-services.service.js";
import { makeOrderServiceRecord } from "./order-services.fixtures.js";

export interface RecordedServiceCall {
    method: string;
    args: unknown[];
}

/** Creates the real HTTP/controller/router pipeline with a replaceable use-case boundary. */
export function createOrderServicesHttpTestApp(overrides: Partial<OrderServicesUseCase> = {}) {
    const calls: RecordedServiceCall[] = [];
    const service: OrderServicesUseCase = {
        list: async (orderId) => {
            calls.push({ method: "list", args: [orderId] });
            return [makeOrderServiceRecord({ order_id: orderId })];
        },
        get: async (orderId, serviceId) => {
            calls.push({ method: "get", args: [orderId, serviceId] });
            return makeOrderServiceRecord({ id: serviceId, order_id: orderId });
        },
        create: async (orderId, input) => {
            calls.push({ method: "create", args: [orderId, input] });
            return makeOrderServiceRecord({ order_id: orderId });
        },
        update: async (orderId, serviceId, input) => {
            calls.push({ method: "update", args: [orderId, serviceId, input] });
            return makeOrderServiceRecord({ id: serviceId, order_id: orderId });
        },
        delete: async (orderId, serviceId) => {
            calls.push({ method: "delete", args: [orderId, serviceId] });
        },
        ...overrides,
    };

    const orderServicesRouter = createOrderServicesRouter(new OrderServicesController(service));
    const app = createApp({
        authRouter: Router(),
        usersRouter: Router(),
        cateringOrdersRouter: Router(),
        orderServicesRouter,
        checkDatabase: async () => undefined,
    });

    return { app, calls };
}
