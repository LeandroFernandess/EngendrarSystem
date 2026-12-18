/**
 * Vercel entry point: the same Express app the Hostinger runs, built by `npm run build`.
 *
 * Every request is rewritten here by `vercel.json`; the configuration comes from the
 * project's environment variables and fails fast when one is missing in production.
 */
import { createApp } from "../dist/server/app.js";
import { loadConfig } from "../dist/server/config.js";

const { app } = createApp({ config: loadConfig() });

export default app;
