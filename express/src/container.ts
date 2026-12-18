import { createApp } from "@/app.factory.js";
import { pool } from "@/configs/neon.config.js";
import { AuthController } from "@/controllers/auth.controller.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import { OrderRecapController } from "@/controllers/order-recap.controller.js";
import { OrderServicesController } from "@/controllers/order-services.controller.js";
import { UsersController } from "@/controllers/users.controller.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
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

const orderRecapRepository = new PgOrderRecapRepository(database);
const orderRecapService = new OrderRecapService(orderRecapRepository);
const orderRecapController = new OrderRecapController(orderRecapService);

const cateringOrdersRouter = createCateringOrdersRouter(cateringOrdersController, ownerGuard, {
    orderRecapController,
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
