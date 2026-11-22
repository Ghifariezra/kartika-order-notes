import { createApp } from "@/app.factory.js";
import { pool } from "@/configs/neon.config.js";
import { CateringOrdersController } from "@/controllers/catering-orders.controller.js";
import { OrderServicesController } from "@/controllers/order-services.controller.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgCateringOrdersRepository } from "@/repositories/catering-orders.repository.js";
import { PgOrderServicesRepository } from "@/repositories/order-services.repository.js";
import { createCateringOrdersRouter } from "@/routes/catering-orders.route.js";
import { createOrderServicesRouter } from "@/routes/order-services.route.js";
import { CateringOrdersService } from "@/services/catering-orders.service.js";
import { OrderServicesService } from "@/services/order-services.service.js";

/** Composition root: concrete infrastructure is constructed and injected in one place. */
const database = new PostgresDatabase(pool);

const cateringOrdersRepository = new PgCateringOrdersRepository(database);
const cateringOrdersService = new CateringOrdersService(cateringOrdersRepository);
const cateringOrdersController = new CateringOrdersController(cateringOrdersService);
const cateringOrdersRouter = createCateringOrdersRouter(cateringOrdersController);

const orderServicesRepository = new PgOrderServicesRepository(database);
const orderServicesService = new OrderServicesService(orderServicesRepository);
const orderServicesController = new OrderServicesController(orderServicesService);
const orderServicesRouter = createOrderServicesRouter(orderServicesController);

export const app = createApp({
    cateringOrdersRouter,
    orderServicesRouter,
    checkDatabase: async () => database.query("SELECT 1"),
});
