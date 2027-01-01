import { defineConfig } from "vitest/config";

// The m module is tested standalone: test/ mirrors src/ file by file
// (src/parser.ts -> test/parser.test.ts) and imports the sources
// directly, with no dependency on the SPA or the repository root.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text", "json-summary"],
    },
  },
});
