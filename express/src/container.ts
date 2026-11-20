import { createApp } from "@/app.factory.js";
import { pool } from "@/configs/neon.config.js";
import { OrderServicesController } from "@/controllers/order-services.controller.js";
import { PostgresDatabase } from "@/infrastructure/database.js";
import { PgOrderServicesRepository } from "@/repositories/order-services.repository.js";
import { createOrderServicesRouter } from "@/routes/order-services.route.js";
import { OrderServicesService } from "@/services/order-services.service.js";

/** Composition root: concrete infrastructure is constructed and injected in one place. */
const database = new PostgresDatabase(pool);
const orderServicesRepository = new PgOrderServicesRepository(database);
const orderServicesService = new OrderServicesService(orderServicesRepository);
const orderServicesController = new OrderServicesController(orderServicesService);
const orderServicesRouter = createOrderServicesRouter(orderServicesController);

export const app = createApp({
    orderServicesRouter,
    checkDatabase: async () => database.query("SELECT 1"),
});
