import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "../src/domain/formula/experimental-formula-engine";

describe("Correctors / Fashion documentation guard", () => {
  it("requires the family coverage document and keeps formula execution disabled", () => {
    expect(
      existsSync(resolve(process.cwd(), "docs/ELGON_CORRECTORS_FASHION_COVERAGE.md")),
    ).toBe(true);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });
});
