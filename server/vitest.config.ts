import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    root: "server",
    include: ["tests/**/*.test.ts"],
    environment: "node",
    env: { NODE_ENV: "test" },
  },
});
