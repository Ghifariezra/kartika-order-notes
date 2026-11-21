import { expect } from "chai";
import { NotFoundError } from "@/errors/http-error.js";
import type {
    OrderServiceRecord,
    OrderServicesRepository,
} from "@/repositories/order-services.repository.js";
import { OrderServicesService } from "@/services/order-services.service.js";

const sampleService: OrderServiceRecord = {
    id: "10",
    order_id: "1",
    service_date: "2026-12-01",
    meal_period: "siang",
    ready_time: "12:00",
    portion_count: 50,
    serving_style: "prasmanan",
    package_name: null,
    unit_price: null,
    service_amount: null,
    notes: null,
    created_at: new Date("2026-11-19T00:00:00.000Z"),
    updated_at: new Date("2026-11-19T00:00:00.000Z"),
    menu_items: [],
};

const createInput = {
    service_date: "2026-12-01",
    meal_period: "siang" as const,
    ready_time: null,
    portion_count: 50,
    serving_style: null,
    package_name: null,
    unit_price: null,
    service_amount: null,
    notes: null,
    menu_items: [],
};

const updateInput = { portion_count: 75 };

type Operation = "list" | "get" | "create" | "update" | "delete";
interface DecisionCase {
    title: string;
    operation: Operation;
    orderExists: boolean;
    serviceExists: boolean;
    deleteResult?: boolean;
    expectedError?: "ORDER_NOT_FOUND" | "ORDER_SERVICE_NOT_FOUND";
    expectedCalls: string[];
}

function makeRepository(options: {
    orderExists?: boolean;
    serviceExists?: boolean;
    deleteResult?: boolean;
}) {
    const calls: string[] = [];
    const hasOrder = options.orderExists ?? true;
    const hasService = options.serviceExists ?? true;
    const deleteResult = options.deleteResult ?? hasService;

    const repository: OrderServicesRepository = {
        async orderExists() {
            calls.push("orderExists");
            return hasOrder;
        },
        async findAllByOrderId() {
            calls.push("findAllByOrderId");
            return hasService ? [sampleService] : [];
        },
        async findById() {
            calls.push("findById");
            return hasService ? sampleService : null;
        },
        async create() {
            calls.push("create");
            return sampleService;
        },
        async update() {
            calls.push("update");
            return hasService ? sampleService : null;
        },
        async delete() {
            calls.push("delete");
            return deleteResult;
        },
    };

    return { repository, calls };
}

const cases: DecisionCase[] = [
    {
        title: "LIST: parent ada -> mengembalikan daftar",
        operation: "list",
        orderExists: true,
        serviceExists: true,
        expectedCalls: ["orderExists", "findAllByOrderId"],
    },
    {
        title: "LIST: parent tidak ada -> ORDER_NOT_FOUND tanpa query child",
        operation: "list",
        orderExists: false,
        serviceExists: true,
        expectedError: "ORDER_NOT_FOUND",
        expectedCalls: ["orderExists"],
    },
    {
        title: "LIST: parent ada tanpa child -> mengembalikan array kosong",
        operation: "list",
        orderExists: true,
        serviceExists: false,
        expectedCalls: ["orderExists", "findAllByOrderId"],
    },
    {
        title: "GET: parent tidak ada -> ORDER_NOT_FOUND",
        operation: "get",
        orderExists: false,
        serviceExists: true,
        expectedError: "ORDER_NOT_FOUND",
        expectedCalls: ["orderExists"],
    },
    {
        title: "GET: parent ada dan child ada -> mengembalikan jadwal",
        operation: "get",
        orderExists: true,
        serviceExists: true,
        expectedCalls: ["orderExists", "findById"],
    },
    {
        title: "GET: parent ada tetapi child tidak ada -> ORDER_SERVICE_NOT_FOUND",
        operation: "get",
        orderExists: true,
        serviceExists: false,
        expectedError: "ORDER_SERVICE_NOT_FOUND",
        expectedCalls: ["orderExists", "findById"],
    },
    {
        title: "CREATE: parent tidak ada -> ORDER_NOT_FOUND tanpa insert",
        operation: "create",
        orderExists: false,
        serviceExists: true,
        expectedError: "ORDER_NOT_FOUND",
        expectedCalls: ["orderExists"],
    },
    {
        title: "CREATE: parent ada -> membuat jadwal",
        operation: "create",
        orderExists: true,
        serviceExists: true,
        expectedCalls: ["orderExists", "create"],
    },
    {
        title: "UPDATE: parent tidak ada -> ORDER_NOT_FOUND tanpa update",
        operation: "update",
        orderExists: false,
        serviceExists: true,
        expectedError: "ORDER_NOT_FOUND",
        expectedCalls: ["orderExists"],
    },
    {
        title: "UPDATE: parent dan child ada -> mengembalikan jadwal terbaru",
        operation: "update",
        orderExists: true,
        serviceExists: true,
        expectedCalls: ["orderExists", "update"],
    },
    {
        title: "UPDATE: parent ada tetapi child tidak ada -> ORDER_SERVICE_NOT_FOUND",
        operation: "update",
        orderExists: true,
        serviceExists: false,
        expectedError: "ORDER_SERVICE_NOT_FOUND",
        expectedCalls: ["orderExists", "update"],
    },
    {
        title: "DELETE: parent tidak ada -> ORDER_NOT_FOUND tanpa delete",
        operation: "delete",
        orderExists: false,
        serviceExists: true,
        expectedError: "ORDER_NOT_FOUND",
        expectedCalls: ["orderExists"],
    },
    {
        title: "DELETE: parent dan child ada -> sukses",
        operation: "delete",
        orderExists: true,
        serviceExists: true,
        deleteResult: true,
        expectedCalls: ["orderExists", "delete"],
    },
    {
        title: "DELETE: parent ada tetapi child tidak ada -> ORDER_SERVICE_NOT_FOUND",
        operation: "delete",
        orderExists: true,
        serviceExists: false,
        deleteResult: false,
        expectedError: "ORDER_SERVICE_NOT_FOUND",
        expectedCalls: ["orderExists", "delete"],
    },
];

async function invoke(service: OrderServicesService, operation: Operation): Promise<unknown> {
    switch (operation) {
        case "list":
            return service.list("1");
        case "get":
            return service.get("1", "10");
        case "create":
            return service.create("1", createInput);
        case "update":
            return service.update("1", "10", updateInput);
        case "delete":
            return service.delete("1", "10");
    }
}

describe("OrderServicesService — decision table", () => {
    for (const scenario of cases) {
        it(scenario.title, async () => {
            const fake = makeRepository(scenario);
            const service = new OrderServicesService(fake.repository);
            const error = await invoke(service, scenario.operation).then(
                () => null,
                (reason: unknown) => reason,
            );

            if (scenario.expectedError) {
                expect(error).to.be.instanceOf(NotFoundError);
                expect((error as NotFoundError).code).to.equal(scenario.expectedError);
            } else {
                expect(error).to.equal(null);
            }

            expect(fake.calls).to.deep.equal(scenario.expectedCalls);
        });
    }
});
