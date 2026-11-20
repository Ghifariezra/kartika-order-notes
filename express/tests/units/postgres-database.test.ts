import { expect } from "chai";
import type { Pool, QueryResult, QueryResultRow } from "pg";
import { PostgresDatabase } from "@/infrastructure/database.js";

interface QueryCall {
    sql: string;
    params?: unknown[];
}

function emptyResult<T extends QueryResultRow = QueryResultRow>(): QueryResult<T> {
    return { rows: [], rowCount: 0, command: "SELECT", oid: 0, fields: [] } as QueryResult<T>;
}

function makePoolMock(options: { failOnSql?: string } = {}) {
    const poolCalls: QueryCall[] = [];
    const clientCalls: QueryCall[] = [];
    let released = false;

    const client = {
        async query<T extends QueryResultRow = QueryResultRow>(sql: string, params?: unknown[]) {
            clientCalls.push({ sql, params });
            if (sql === options.failOnSql) throw new Error("simulated query failure");
            return emptyResult<T>();
        },
        release() {
            released = true;
        },
    };

    const pool = {
        async query<T extends QueryResultRow = QueryResultRow>(sql: string, params?: unknown[]) {
            poolCalls.push({ sql, params });
            return emptyResult<T>();
        },
        async connect() {
            return client;
        },
    } as unknown as Pool;

    return {
        pool,
        poolCalls,
        clientCalls,
        wasReleased: () => released,
    };
}

describe("PostgresDatabase", () => {
    it("delegates non-transactional queries to the injected pool", async () => {
        const fake = makePoolMock();
        const database = new PostgresDatabase(fake.pool);

        await database.query("SELECT $1", [42]);

        expect(fake.poolCalls).to.deep.equal([{ sql: "SELECT $1", params: [42] }]);
        expect(fake.clientCalls).to.have.length(0);
    });

    it("commits successful work and always releases the checked-out client", async () => {
        const fake = makePoolMock();
        const database = new PostgresDatabase(fake.pool);

        const result = await database.transaction(async (connection) => {
            await connection.query("INSERT INTO sample (value) VALUES ($1)", ["ok"]);
            return "committed";
        });

        expect(result).to.equal("committed");
        expect(fake.clientCalls.map((call) => call.sql)).to.deep.equal([
            "BEGIN",
            "INSERT INTO sample (value) VALUES ($1)",
            "COMMIT",
        ]);
        expect(fake.wasReleased()).to.equal(true);
    });

    it("rolls back failed work, rethrows the original error, and releases the client", async () => {
        const fake = makePoolMock({ failOnSql: "UPDATE sample SET value = $1" });
        const database = new PostgresDatabase(fake.pool);
        const error = await database
            .transaction(async (connection) => {
                await connection.query("UPDATE sample SET value = $1", ["broken"]);
            })
            .then(
                () => null,
                (reason: unknown) => reason,
            );

        expect(error).to.be.instanceOf(Error);
        expect((error as Error).message).to.equal("simulated query failure");
        expect(fake.clientCalls.map((call) => call.sql)).to.deep.equal([
            "BEGIN",
            "UPDATE sample SET value = $1",
            "ROLLBACK",
        ]);
        expect(fake.wasReleased()).to.equal(true);
    });
});
