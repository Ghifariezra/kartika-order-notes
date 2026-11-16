import cors from "cors";
import type { NextFunction, Request, Response } from "express";
import express from "express";
import { query } from "@/configs/neon.config.js";

export const app = express();
app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Ringan, tidak menyentuh database (juga untuk membangunkan server free tier)
app.get("/api/v1/health", (_req, res) => {
    res.json({ success: true, data: { status: "ok" } });
});

// Express 5 otomatis meneruskan error dari handler async ke error handler
app.get("/api/v1/health/db", async (_req, res) => {
    await query("SELECT 1");
    res.json({ success: true, data: { database: "ok" } });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Terjadi kesalahan pada server", details: [] },
    });
});
