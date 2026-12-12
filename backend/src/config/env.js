import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(backendRoot, ".env") });

/**
 * Validates required environment variables and returns normalized config.
 * @param {NodeJS.ProcessEnv} sourceEnv
 */
export function loadEnv(sourceEnv = process.env) {
  const required = ["DATABASE_URL", "JWT_SECRET"];
  const missing = required.filter(
    (key) => !sourceEnv[key] || String(sourceEnv[key]).trim() === ""
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}`
    );
  }

  const parsedPort = Number(sourceEnv.PORT || 5000);
  if (!Number.isInteger(parsedPort) || parsedPort <= 0 || parsedPort > 65535) {
    throw new Error(`Invalid PORT value: ${sourceEnv.PORT}`);
  }

  return {
    nodeEnv: sourceEnv.NODE_ENV || "development",
    port: parsedPort,
    databaseUrl: sourceEnv.DATABASE_URL,
    jwtSecret: sourceEnv.JWT_SECRET,
    jwtExpiresIn: sourceEnv.JWT_EXPIRES_IN || "1d",
    corsOrigin: sourceEnv.CORS_ORIGIN || "*",
    enableOverdueCron: sourceEnv.ENABLE_OVERDUE_CRON !== "false"
  };
}

export const env = loadEnv();
