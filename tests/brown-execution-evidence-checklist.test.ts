import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "../src/domain/formula/experimental-formula-engine";

describe("Brown execution evidence documentation guard", () => {
  it("requires the evidence checklist and keeps official formula execution disabled", () => {
    const checklistPath = resolve(
      process.cwd(),
      "docs/ELGON_BROWN_EXECUTION_EVIDENCE_CHECKLIST.md",
    );

    expect(existsSync(checklistPath)).toBe(true);
    expect(readFileSync(checklistPath, "utf8")).toContain(
      "approved_for_formula_execution = false",
    );
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });
});
