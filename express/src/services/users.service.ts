import { NotFoundError } from "@/errors/http-error.js";
import type {
    CreateUserRecord,
    UpdateUserRecord,
    UserListResult,
    UserRecord,
    UsersRepository,
} from "@/repositories/users.repository.js";
import type {
    CreateUserInput,
    ListUsersQuery,
    UpdateUserInput,
} from "@/schemas/services/users/users.schema.js";
import { hashPassword } from "@/utils/password.js";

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
        const user = await this.repository.findById(userId);
        if (!user) throw new NotFoundError("USER_NOT_FOUND", "Pengguna tidak ditemukan");
        return user;
    }

    async create(input: CreateUserInput): Promise<UserRecord> {
        const record: CreateUserRecord = {
            full_name: input.full_name,
            email: input.email,
            password_hash: await hashPassword(input.password),
        };
        return this.repository.create(record);
    }

    async update(userId: string, input: UpdateUserInput): Promise<UserRecord> {
        const { password, ...fields } = input;
        const changes: UpdateUserRecord = { ...fields };
        if (password !== undefined) {
            changes.password_hash = await hashPassword(password);
        }

        const user = await this.repository.update(userId, changes);
        if (!user) throw new NotFoundError("USER_NOT_FOUND", "Pengguna tidak ditemukan");
        return user;
    }

    async deactivate(userId: string): Promise<UserRecord> {
        const user = await this.repository.deactivate(userId);
        if (!user) throw new NotFoundError("USER_NOT_FOUND", "Pengguna tidak ditemukan");
        return user;
    }
}
