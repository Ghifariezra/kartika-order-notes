import { app } from "@/app.js";
import { env } from "@/configs/env.config.js";
import { closePool } from "@/configs/neon.config.js";

const server = app.listen(env.PORT, () => {
    console.log(`API running at http://localhost:${env.PORT}`);
});

const shutdown = () =>
    server.close(async () => {
        await closePool();
        process.exit(0);
    });
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
