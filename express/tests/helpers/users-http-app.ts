import { Router } from "express";
import { createApp } from "@/app.factory.js";
import { UsersController } from "@/controllers/users.controller.js";
import type { UserListResult, UserRecord } from "@/repositories/users.repository.js";
import { createUsersRouter } from "@/routes/users.route.js";
import type {
    CreateUserInput,
    ListUsersQuery,
    UpdateUserInput,
} from "@/schemas/services/users/users.schema.js";
import type { UsersUseCase } from "@/services/users.service.js";
import { makeUserRecord } from "./users.fixtures.js";

export interface RecordedUserCall {
    method: string;
    args: unknown[];
}

const sampleUser = makeUserRecord();

const sampleList: UserListResult = {
    items: [sampleUser],
    pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
};

/** Exercises the real Express/controller/router pipeline with a replaceable use-case boundary. */
export function createUsersHttpTestApp(overrides: Partial<UsersUseCase> = {}) {
    const calls: RecordedUserCall[] = [];
    const service: UsersUseCase = {
        list: async (query: ListUsersQuery) => {
            calls.push({ method: "list", args: [query] });
            return sampleList;
        },
        get: async (userId: string) => {
            calls.push({ method: "get", args: [userId] });
            return sampleUser;
        },
        create: async (input: CreateUserInput) => {
            calls.push({ method: "create", args: [input] });
            return sampleUser;
        },
        update: async (userId: string, input: UpdateUserInput) => {
            calls.push({ method: "update", args: [userId, input] });
            return sampleUser;
        },
        deactivate: async (userId: string): Promise<UserRecord> => {
            calls.push({ method: "deactivate", args: [userId] });
            return makeUserRecord({ id: userId, is_active: false });
        },
        ...overrides,
    };

    const app = createApp({
        authRouter: Router(),
        usersRouter: createUsersRouter(new UsersController(service)),
        cateringOrdersRouter: Router(),
        orderServicesRouter: Router(),
        checkDatabase: async () => undefined,
    });

    return { app, calls };
}
