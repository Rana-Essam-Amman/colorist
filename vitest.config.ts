import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "tests/**/*.test.ts",
      "tests/**/*.test.tsx",
      "src/domain/formula/experimental-formula-engine.test.ts",
      "src/domain/formula/reel1-technique-safety.test.ts",
      "src/domain/formula/reel2-technique-safety.test.ts",
      "src/domain/formula/reel3-technique-safety.test.ts",
      "src/domain/formula/reel4-ultra-blonde.test.ts",
      "src/domain/formula/reel5-base10-toning.test.ts",
      "src/domain/formula/reel6-champagne-blonde.test.ts",
      "src/domain/formula/reel7-materials-ambre-balayage.test.ts",
      "src/domain/formula/reel8-jo-gandomi.test.ts",
      "src/domain/formula/color-preview.test.ts",
      "src/domain/outcomes/salon-experience.test.ts",
      "src/domain/formula/grey-coverage-guards.test.ts",
      "src/domain/formula/elgon-shade-code.test.ts",
      "src/domain/formula/moda-styling-shade-classification.test.ts"
    ],
    coverage: {
      enabled: false
    }
  }
});
