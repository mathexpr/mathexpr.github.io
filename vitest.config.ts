import { defineConfig } from "vitest/config";

// Repository-wide run: the SPA tests in test/ plus the m module tests
// in packages/m/test/ (which mirror packages/m/src/ file by file and
// can also run standalone via `pnpm --filter m test`). The m tests
// import the m sources directly, so coverage measures src/, not dist.
export default defineConfig({
  test: {
    // Tests are pure and share no mutable fixtures (evaluate resets
    // its budget per call), so workers are reused across files:
    // per-file isolation cost ~5s of worker startup for nothing.
    isolate: false,
    include: ["test/**/*.test.ts", "packages/m/test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["packages/m/src/**/*.ts", "src/state.ts"],
      reporter: ["text", "json-summary"],
    },
  },
});
