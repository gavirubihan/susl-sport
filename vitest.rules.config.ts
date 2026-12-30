import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const resolvePath = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
    include: ["firestore/tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 15_000,
  },
  resolve: {
    alias: {
      "@": resolvePath("./src"),
      "server-only": resolvePath("./tests/mocks/server-only.ts"),
    },
  },
});
