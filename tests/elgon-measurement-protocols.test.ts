import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "../src/domain/formula/experimental-formula-engine";

describe("Elgon measurement protocol documentation guard", () => {
  it("requires both protocols and keeps official formula execution disabled", () => {
    expect(
      existsSync(resolve(process.cwd(), "docs/ELGON_SALON_CONSUMPTION_PROTOCOL.md")),
    ).toBe(true);
    expect(
      existsSync(resolve(process.cwd(), "docs/ELGON_DENSITY_PROTOCOL.md")),
    ).toBe(true);
    expect(
      existsSync(resolve(process.cwd(), "docs/ELGON_BROWN_15_CODES_MEASUREMENT_PROTOCOL.md")),
    ).toBe(true);
    expect(
      existsSync(resolve(process.cwd(), "docs/ELGON_BROWN_DENSITY_RESULTS.md")),
    ).toBe(true);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });
});
