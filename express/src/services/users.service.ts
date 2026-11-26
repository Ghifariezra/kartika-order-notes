import { NotFoundError } from "@/errors/http-error.js";
import type {
    UserListResult,
    UserRecord,
    UsersRepository,
} from "@/repositories/users.repository.js";
import type {
    CreateUserInput,
    ListUsersQuery,
    UpdateUserInput,
} from "@/schemas/services/users/users.schema.js";
import { buildCreateUserRecord, buildUpdateUserRecord } from "@/services/user-record.factory.js";

export interface UsersUseCase {
    list(query: ListUsersQuery): Promise<UserListResult>;
    get(userId: string): Promise<UserRecord>;
    create(input: CreateUserInput): Promise<UserRecord>;
    update(userId: string, input: UpdateUserInput): Promise<UserRecord>;
    deactivate(userId: string): Promise<UserRecord>;
}

/** User application service. Passwords are hashed here before repository persistence. */
export class UsersService implements UsersUseCase {
    constructor(private readonly repository: UsersRepository) {}

    list(query: ListUsersQuery): Promise<UserListResult> {
        return this.repository.findAll(query);
    }

    async get(userId: string): Promise<UserRecord> {
        return this.requireUser(await this.repository.findById(userId));
    }

    async create(input: CreateUserInput): Promise<UserRecord> {
        return this.repository.create(await buildCreateUserRecord(input));
    }

    async update(userId: string, input: UpdateUserInput): Promise<UserRecord> {
        const changes = await buildUpdateUserRecord(input);
        return this.requireUser(await this.repository.update(userId, changes));
    }

    async deactivate(userId: string): Promise<UserRecord> {
        return this.requireUser(await this.repository.deactivate(userId));
    }

    private requireUser(user: UserRecord | null): UserRecord {
        if (!user) throw new NotFoundError("USER_NOT_FOUND", "Pengguna tidak ditemukan");
        return user;
    }
}
