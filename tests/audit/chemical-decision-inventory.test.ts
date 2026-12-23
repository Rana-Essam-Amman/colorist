import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("chemical decision inventory", () => {
  it("reconciles every search hit to an explicit classification", () => {
    const output = execFileSync(process.execPath, ["scripts/audit-chemical-decisions.mjs", "--check"], {
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    });
    expect(output).toContain("CHEMICAL_DECISION_AUDIT_SUMMARY");
  });
});
