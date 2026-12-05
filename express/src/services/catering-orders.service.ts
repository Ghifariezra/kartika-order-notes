import type {
    CateringOrderListResult,
    CateringOrdersRepository,
} from "@/repositories/catering-orders.repository.js";
import type { ListCateringOrdersQuery } from "@/schemas/services/orders/catering-orders.schema.js";

export interface CateringOrdersUseCase {
    list(query: ListCateringOrdersQuery, ownerId: string): Promise<CateringOrderListResult>;
}

/** Application use case for reading the order collection. */
export class CateringOrdersService implements CateringOrdersUseCase {
    constructor(private readonly repository: CateringOrdersRepository) {}

    list(query: ListCateringOrdersQuery, ownerId: string): Promise<CateringOrderListResult> {
        return this.repository.findAll(query, ownerId);
    }
}
