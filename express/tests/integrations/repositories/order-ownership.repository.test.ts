import {
    cleanupOrdersByPrefix,
    cleanupUsersByPrefix,
    MISSING_ID,
    testLabel,
} from "@tests/helpers/db.js";
import { expect } from "chai";
import { pool, query } from "@/configs/neon.config.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgCateringOrdersRepository } from "@/repositories/catering-orders.repository.js";
import { PgOrderOwnershipRepository } from "@/repositories/order-ownership.repository.js";
import { PgUsersRepository } from "@/repositories/users.repository.js";

const prefix = testLabel();
const database = new PostgresDatabase(pool);
const usersRepository = new PgUsersRepository(database);
const ownership = new PgOrderOwnershipRepository(database);
const ordersRepository = new PgCateringOrdersRepository(database);

async function insertOrder(label: string, userId: string | null): Promise<string> {
    const { rows } = await query<{ id: string }>(
        `INSERT INTO catering_orders (event_label, delivery_address, user_id)
         VALUES ($1, 'Jl. Uji No. 1', $2) RETURNING id`,
        [label, userId],
    );
    return rows[0]?.id as string;
}

describe("Order ownership (PostgreSQL integration)", function () {
    this.timeout(60_000);

    let aliceId: string;
    let bobId: string;
    let aliceOrder: string;
    let bobOrder: string;
    let legacyOrder: string;

    before(async () => {
        const hash = "argon2id$test-hash-not-used-for-login";
        aliceId = (
            await usersRepository.create({
                full_name: "Alice",
                email: `${prefix}+alice@example.test`,
                password_hash: hash,
            })
        ).id;
        bobId = (
            await usersRepository.create({
                full_name: "Bob",
                email: `${prefix}+bob@example.test`,
                password_hash: hash,
            })
        ).id;
        aliceOrder = await insertOrder(`${prefix}:alice`, aliceId);
        bobOrder = await insertOrder(`${prefix}:bob`, bobId);
        legacyOrder = await insertOrder(`${prefix}:legacy`, null);
    });

    after(async () => {
        await cleanupOrdersByPrefix(prefix);
        await cleanupUsersByPrefix(prefix);
    });

    it("isOwnedBy is true only for the owner", async () => {
        expect(await ownership.isOwnedBy(aliceOrder, aliceId)).to.equal(true);
        expect(await ownership.isOwnedBy(aliceOrder, bobId)).to.equal(false);
        expect(await ownership.isOwnedBy(bobOrder, aliceId)).to.equal(false);
    });

    it("isOwnedBy is false for legacy orders without an owner and for missing orders", async () => {
        expect(await ownership.isOwnedBy(legacyOrder, aliceId)).to.equal(false);
        expect(await ownership.isOwnedBy(MISSING_ID, aliceId)).to.equal(false);
    });

    it("findAll with an owner returns only that user's orders", async () => {
        const result = await ordersRepository.findAll({ q: prefix, page: 1, limit: 20 }, aliceId);

        expect(result.pagination.total).to.equal(1);
        expect(result.items.map((order) => order.id)).to.deep.equal([aliceOrder]);
        expect(result.items[0]?.user_id).to.equal(aliceId);
    });
});
