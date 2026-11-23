import { createApp } from "@/app.factory.js";
import { pool } from "@/configs/neon.config.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import { OrderServicesController } from "@/controllers/order-services.controller.js";
import { UsersController } from "@/controllers/users.controller.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgCateringOrdersRepository } from "@/repositories/catering-orders.repository.js";
import { PgOrderServicesRepository } from "@/repositories/order-services.repository.js";
import { PgUsersRepository } from "@/repositories/users.repository.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import { createOrderServicesRouter } from "@/routes/order-services.route.js";
import { createUsersRouter } from "@/routes/users.route.js";
import { CateringOrdersService } from "@/services/catering-orders.service.js";
import { OrderServicesService } from "@/services/order-services.service.js";
import { UsersService } from "@/services/users.service.js";

/** Composition root: concrete infrastructure is constructed and injected in one place. */
const database = new PostgresDatabase(pool);

const usersRepository = new PgUsersRepository(database);
const usersService = new UsersService(usersRepository);
const usersController = new UsersController(usersService);
const usersRouter = createUsersRouter(usersController);

const cateringOrdersRepository = new PgCateringOrdersRepository(database);
const cateringOrdersService = new CateringOrdersService(cateringOrdersRepository);
const cateringOrdersController = new CateringOrdersController(cateringOrdersService);
const cateringOrdersRouter = createCateringOrdersRouter(cateringOrdersController);

const orderServicesRepository = new PgOrderServicesRepository(database);
const orderServicesService = new OrderServicesService(orderServicesRepository);
const orderServicesController = new OrderServicesController(orderServicesService);
const orderServicesRouter = createOrderServicesRouter(orderServicesController);

export const app = createApp({
    usersRouter,
    cateringOrdersRouter,
    orderServicesRouter,
    checkDatabase: async () => database.query("SELECT 1"),
});
