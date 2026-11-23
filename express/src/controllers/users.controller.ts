import type { Request, Response } from "express";
import {
    createUserSchema,
    listUsersQuerySchema,
    updateUserSchema,
    userIdParamsSchema,
} from "@/schemas/services/users/users.schema.js";
import type { UsersUseCase } from "@/services/users.service.js";
import { sendSuccess } from "@/utils/http-response.js";
import { parseRequest } from "@/utils/parse-request.js";

/** HTTP adapter for user management. Password hashes are never included in response objects. */
export class UsersController {
    constructor(private readonly service: UsersUseCase) {}

    readonly list = async (request: Request, response: Response): Promise<void> => {
        const query = parseRequest(listUsersQuerySchema, request.query);
        const data = await this.service.list(query);
        sendSuccess(response, 200, data);
    };

    readonly get = async (request: Request, response: Response): Promise<void> => {
        const { userId } = parseRequest(userIdParamsSchema, request.params);
        const data = await this.service.get(userId);
        sendSuccess(response, 200, data);
    };

    readonly create = async (request: Request, response: Response): Promise<void> => {
        const input = parseRequest(createUserSchema, request.body);
        const data = await this.service.create(input);
        sendSuccess(response, 201, data);
    };

    readonly update = async (request: Request, response: Response): Promise<void> => {
        const { userId } = parseRequest(userIdParamsSchema, request.params);
        const input = parseRequest(updateUserSchema, request.body);
        const data = await this.service.update(userId, input);
        sendSuccess(response, 200, data);
    };

    readonly deactivate = async (request: Request, response: Response): Promise<void> => {
        const { userId } = parseRequest(userIdParamsSchema, request.params);
        const data = await this.service.deactivate(userId);
        sendSuccess(response, 200, {
            id: data.id,
            is_active: data.is_active,
            deactivated: true,
        });
    };
}
