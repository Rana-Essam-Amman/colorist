import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "tests/**/*.test.ts",
      "tests/**/*.test.tsx",
      "src/domain/formula/experimental-formula-engine.test.ts",
      "src/domain/formula/grey-coverage-guards.test.ts"
    ],
    coverage: {
      enabled: false
    }
  }
});
