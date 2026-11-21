import type { Request, Response } from "express";
import type { ZodType } from "zod";
import { type ErrorDetail, ValidationError } from "@/errors/http-error.js";
import {
    createOrderServiceSchema,
    orderIdParamsSchema,
    orderServiceParamsSchema,
    updateOrderServiceSchema,
} from "@/schemas/services/orders/order-services.schema.js";
import type { OrderServicesUseCase } from "@/services/order-services.service.js";
import { sendSuccess } from "@/utils/http-response.js";

/** HTTP adapter. Validation and HTTP serialization live here; business rules stay in the service. */
export class OrderServicesController {
    constructor(private readonly service: OrderServicesUseCase) {}

    readonly list = async (request: Request, response: Response): Promise<void> => {
        const { orderId } = this.parse(orderIdParamsSchema, request.params);
        const data = await this.service.list(orderId);
        sendSuccess(response, 200, data);
    };

    readonly get = async (request: Request, response: Response): Promise<void> => {
        const { orderId, serviceId } = this.parse(orderServiceParamsSchema, request.params);
        const data = await this.service.get(orderId, serviceId);
        sendSuccess(response, 200, data);
    };

    readonly create = async (request: Request, response: Response): Promise<void> => {
        const { orderId } = this.parse(orderIdParamsSchema, request.params);
        const input = this.parse(createOrderServiceSchema, request.body);
        const data = await this.service.create(orderId, input);
        sendSuccess(response, 201, data);
    };

    readonly update = async (request: Request, response: Response): Promise<void> => {
        const { orderId, serviceId } = this.parse(orderServiceParamsSchema, request.params);
        const input = this.parse(updateOrderServiceSchema, request.body);
        const data = await this.service.update(orderId, serviceId, input);
        sendSuccess(response, 200, data);
    };

    readonly delete = async (request: Request, response: Response): Promise<void> => {
        const { orderId, serviceId } = this.parse(orderServiceParamsSchema, request.params);
        await this.service.delete(orderId, serviceId);
        sendSuccess(response, 200, { id: serviceId, deleted: true });
    };

    private parse<T>(schema: ZodType<T>, input: unknown): T {
        const result = schema.safeParse(input);
        if (!result.success) {
            const details: ErrorDetail[] = result.error.issues.map((issue) => ({
                field: issue.path.map(String).join("."),
                message: issue.message,
            }));
            throw new ValidationError(details);
        }
        return result.data;
    }
}
