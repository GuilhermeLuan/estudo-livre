import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname + "/src" } },
  test: { exclude: ["e2e/**", "node_modules/**"], globalSetup: "./tests/global-setup.ts", setupFiles: "./tests/setup.ts" },
});
