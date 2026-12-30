import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const resolvePath = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/api/**/*.test.ts"],
    clearMocks: true,
    restoreMocks: true,
  },
  resolve: {
    alias: {
      "@": resolvePath("./src"),
      "server-only": resolvePath("./tests/mocks/server-only.ts"),
    },
  },
});
