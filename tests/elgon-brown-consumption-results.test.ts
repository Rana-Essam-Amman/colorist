import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "../src/domain/formula/experimental-formula-engine";

describe("Elgon Brown consumption results documentation guard", () => {
  it("requires the salon results register and keeps formula execution disabled", () => {
    expect(
      existsSync(resolve(process.cwd(), "docs/ELGON_BROWN_CONSUMPTION_RESULTS.md")),
    ).toBe(true);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });
});
