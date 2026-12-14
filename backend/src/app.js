import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import { env } from "./config/env.js";
import authRoutes from "./routes/authRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import authMiddleware from "./middleware/authMiddleware.js";
import { errorHandler, notFoundHandler } from "./middleware/errorMiddleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Builds and configures the Express application without binding a port.
 */
export function createApp() {
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", message: "Backend Running" });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/tasks", authMiddleware, taskRoutes);
  app.use("/api", notFoundHandler);

  const frontendDir = path.resolve(__dirname, "../../frontend");
  app.use(express.static(frontendDir));

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
