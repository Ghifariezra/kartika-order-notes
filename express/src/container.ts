import { createApp } from "@/app.factory.js";
import { env } from "@/configs/env.config.js";
import { pool } from "@/configs/neon.config.js";
import { AuthController } from "@/controllers/auth.controller.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import { OrderRecapController } from "@/controllers/order-recap.controller.js";
import { OrderServicesController } from "@/controllers/order-services.controller.js";
import { ParseChatController } from "@/controllers/parse-chat.controller.js";
import { UsersController } from "@/controllers/users.controller.js";
import { HttpAiParserClient } from "@/infrastructure/ai-parser.client.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { createParseChatRateLimiter } from "@/middlewares/rate-limit.js";
import { requireAuth } from "@/middlewares/require-auth.js";
import { requireOrderOwner } from "@/middlewares/require-order-owner.js";
import { PgAuthRepository } from "@/repositories/auth.repository.js";
import { PgCateringOrdersRepository } from "@/repositories/catering-orders.repository.js";
import { PgOrderOwnershipRepository } from "@/repositories/order-ownership.repository.js";
import { PgOrderRecapRepository } from "@/repositories/order-recap.repository.js";
import { PgOrderServicesRepository } from "@/repositories/order-services.repository.js";
import { PgUsersRepository } from "@/repositories/users.repository.js";
import { createAuthRouter } from "@/routes/auth.route.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import { createOrderServicesRouter } from "@/routes/order-services.route.js";
import { createUsersRouter } from "@/routes/users.route.js";
import { AuthService } from "@/services/auth.service.js";
import { CateringOrdersService } from "@/services/catering-orders.service.js";
import { OrderRecapService } from "@/services/order-recap.service.js";
import { OrderServicesService } from "@/services/order-services.service.js";
import { ParseChatService } from "@/services/parse-chat.service.js";
import { UsersService } from "@/services/users.service.js";
import { checkEmailDomain } from "@/utils/email-domain.js";

/** Composition root: concrete infrastructure is constructed and injected in one place. */
const database = new PostgresDatabase(pool);

const authRepository = new PgAuthRepository(database);
const authService = new AuthService(authRepository, checkEmailDomain);
const authController = new AuthController(authService);
const authRouter = createAuthRouter(authController, authService);

const usersRepository = new PgUsersRepository(database);
const usersService = new UsersService(usersRepository);
const usersController = new UsersController(usersService);
const usersRouter = createUsersRouter(usersController);

const cateringOrdersRepository = new PgCateringOrdersRepository(database);
const cateringOrdersService = new CateringOrdersService(cateringOrdersRepository);
const cateringOrdersController = new CateringOrdersController(cateringOrdersService);

const orderServicesRepository = new PgOrderServicesRepository(database);
const orderServicesService = new OrderServicesService(orderServicesRepository);
const orderServicesController = new OrderServicesController(orderServicesService);
const orderServicesRouter = createOrderServicesRouter(orderServicesController);
const orderOwnershipRepository = new PgOrderOwnershipRepository(database);
const ownerGuard = requireOrderOwner(orderOwnershipRepository);

if (env.NODE_ENV === "production" && !env.AI_INTERNAL_KEY) {
    console.warn(
        "[ai] AI_INTERNAL_KEY kosong pada production; request ke FastAPI dapat ditolak 401.",
    );
}

const aiParserClient = new HttpAiParserClient({
    baseUrl: env.AI_SERVICE_URL,
    internalKey: env.AI_INTERNAL_KEY,
});
const parseChatService = new ParseChatService(aiParserClient);
const parseChatController = new ParseChatController(parseChatService);
const parseChatRateLimiter = createParseChatRateLimiter();

const orderRecapRepository = new PgOrderRecapRepository(database);
const orderRecapService = new OrderRecapService(orderRecapRepository);
const orderRecapController = new OrderRecapController(orderRecapService);

const cateringOrdersRouter = createCateringOrdersRouter(cateringOrdersController, ownerGuard, {
    orderRecapController,
    parseChatController,
    parseChatRateLimiter,
});

export const app = createApp({
    authRouter,
    usersRouter,
    cateringOrdersRouter,
    orderServicesRouter,
    checkDatabase: async () => database.query("SELECT 1"),
    orderGuards: {
        requireAuth: requireAuth(authService),
        requireOrderOwner: ownerGuard,
    },
});
