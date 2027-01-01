import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      // Tests exercise the m source directly (coverage); the built
      // dist is smoke-tested separately via Node (see README).
      {
        find: /^m$/,
        replacement: fileURLToPath(new URL("./packages/m/src/index.ts", import.meta.url)),
      },
    ],
  },
  test: {
    include: ["test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["packages/m/src/**/*.ts", "src/state.ts"],
      reporter: ["text", "json-summary"],
    },
  },
});
