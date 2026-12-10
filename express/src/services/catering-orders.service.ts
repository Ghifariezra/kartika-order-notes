import type {
    CateringOrderListResult,
    CateringOrderRecord,
    CateringOrdersRepository,
} from "@/repositories/catering-orders.repository.js";
import type {
    CreateCateringOrderInput,
    ListCateringOrdersQuery,
} from "@/schemas/services/orders/catering-orders.schema.js";

export interface CateringOrdersUseCase {
    list(query: ListCateringOrdersQuery, ownerId: string): Promise<CateringOrderListResult>;
    create(input: CreateCateringOrderInput, ownerId: string): Promise<CateringOrderRecord>;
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
}
