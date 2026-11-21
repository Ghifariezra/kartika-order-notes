import { app } from "@/app.js";
import { env } from "@/configs/env.config.js";
import { closePool } from "@/configs/neon.config.js";

const server = app.listen(env.PORT, "0.0.0.0", () => {
    console.log(`API running on port ${env.PORT}`);
});

const shutdown = () =>
    server.close(async () => {
        await closePool();
        process.exit(0);
    });
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
