import { NotFoundError } from "@/errors/http-error.js";
import type {
    CateringOrderListResult,
    CateringOrderRecord,
    CateringOrdersRepository,
} from "@/repositories/catering-orders.repository.js";
import type {
    CreateCateringOrderInput,
    ListCateringOrdersQuery,
    UpdateCateringOrderInput,
} from "@/schemas/services/orders/catering-orders.schema.js";

export interface CateringOrdersUseCase {
    list(query: ListCateringOrdersQuery, ownerId: string): Promise<CateringOrderListResult>;
    create(input: CreateCateringOrderInput, ownerId: string): Promise<CateringOrderRecord>;
    getById(orderId: string, ownerId: string): Promise<CateringOrderRecord>;
    update(
        orderId: string,
        input: UpdateCateringOrderInput,
        ownerId: string,
    ): Promise<CateringOrderRecord>;
    delete(orderId: string, ownerId: string): Promise<void>;
}

/** Application use case for the catering-order collection. */
export class CateringOrdersService implements CateringOrdersUseCase {
    constructor(private readonly repository: CateringOrdersRepository) {}

    list(query: ListCateringOrdersQuery, ownerId: string): Promise<CateringOrderListResult> {
        return this.repository.findAll(query, ownerId);
    }

    create(input: CreateCateringOrderInput, ownerId: string): Promise<CateringOrderRecord> {
        return this.repository.create(input, ownerId);
    }

    async getById(orderId: string, ownerId: string): Promise<CateringOrderRecord> {
        const order = await this.repository.findById(orderId, ownerId);
        if (!order) throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
        return order;
    }

    async update(
        orderId: string,
        input: UpdateCateringOrderInput,
        ownerId: string,
    ): Promise<CateringOrderRecord> {
        const updated = await this.repository.update(orderId, ownerId, input);
        if (!updated) throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
        return updated;
    }

    async delete(orderId: string, ownerId: string): Promise<void> {
        const deleted = await this.repository.delete(orderId, ownerId);
        if (!deleted) throw new NotFoundError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan");
    }
}
