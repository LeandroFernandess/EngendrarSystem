/**
 * Entry point: loads the configuration and listens on `PORT`.
 *
 * The Hostinger runs `dist/server/index.js` with `PORT` set; locally a `.env`
 * at the repository root is read for the variables not already set (never in
 * production, where the hPanel holds them).
 */
import { existsSync } from "node:fs";
import { createApp } from "./app.js";
import { ConfigError, emailWarnings, loadConfig } from "./config.js";
import { PATHS } from "./paths.js";

if (process.env.NODE_ENV !== "production" && existsSync(PATHS.envFile)) {
  process.loadEnvFile(PATHS.envFile);
}

let config;
try {
  config = loadConfig();
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}

for (const warning of emailWarnings(config)) console.warn(warning);

const { app } = createApp({ config });
const server = app.listen(config.port, () => {
  console.info(`EngendrarSystem listening on port ${config.port}`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
