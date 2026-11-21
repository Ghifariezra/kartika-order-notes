import { NotFoundError } from "@/errors/http-error.js";
import type {
    OrderServiceRecord,
    OrderServicesRepository,
} from "@/repositories/order-services.repository.js";
import type {
    CreateOrderServiceInput,
    UpdateOrderServiceInput,
} from "@/schemas/services/orders/order-services.schema.js";

export interface OrderServicesUseCase {
    list(orderId: string): Promise<OrderServiceRecord[]>;
    get(orderId: string, serviceId: string): Promise<OrderServiceRecord>;
    create(orderId: string, input: CreateOrderServiceInput): Promise<OrderServiceRecord>;
    update(
        orderId: string,
        serviceId: string,
        input: UpdateOrderServiceInput,
    ): Promise<OrderServiceRecord>;
    delete(orderId: string, serviceId: string): Promise<void>;
}

/** Business layer. It depends on a repository contract, never on Express or PostgreSQL. */
export class OrderServicesService implements OrderServicesUseCase {
    constructor(private readonly repository: OrderServicesRepository) {}

    async list(orderId: string): Promise<OrderServiceRecord[]> {
        await this.ensureOrderExists(orderId);
        return this.repository.findAllByOrderId(orderId);
    }

    async get(orderId: string, serviceId: string): Promise<OrderServiceRecord> {
        await this.ensureOrderExists(orderId);
        const service = await this.repository.findById(orderId, serviceId);
        if (!service) {
            throw new NotFoundError("ORDER_SERVICE_NOT_FOUND", "Jadwal pesanan tidak ditemukan");
        }
        return service;
    }

    async create(orderId: string, input: CreateOrderServiceInput): Promise<OrderServiceRecord> {
        await this.ensureOrderExists(orderId);
        return this.repository.create(orderId, input);
    }

    async update(
        orderId: string,
        serviceId: string,
        input: UpdateOrderServiceInput,
    ): Promise<OrderServiceRecord> {
        await this.ensureOrderExists(orderId);
        const service = await this.repository.update(orderId, serviceId, input);
        if (!service) {
            throw new NotFoundError("ORDER_SERVICE_NOT_FOUND", "Jadwal pesanan tidak ditemukan");
        }
        return service;
    }

    async delete(orderId: string, serviceId: string): Promise<void> {
        await this.ensureOrderExists(orderId);
        const deleted = await this.repository.delete(orderId, serviceId);
        if (!deleted) {
            throw new NotFoundError("ORDER_SERVICE_NOT_FOUND", "Jadwal pesanan tidak ditemukan");
        }
    }

    private async ensureOrderExists(orderId: string): Promise<void> {
        const exists = await this.repository.orderExists(orderId);
        if (!exists) {
            throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
        }
    }
}
