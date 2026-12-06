import { describe, expect, it } from "vitest";
import inventory from "../../data/elgon/get-the-color-dolce/sales-tool-shade-inventory.json" with { type: "json" };

describe("Elgon GET THE COLOR DOLCE sales-tool code inventory", () => {
  it("records 54 unique printed codes across 13 manufacturer-named series", () => {
    expect(inventory.declaredShadeCount).toBe(54);
    expect(inventory.codeCount).toBe(54);
    expect(inventory.uniqueCodeCount).toBe(54);
    expect(inventory.seriesCount).toBe(13);
    expect(inventory.entries).toHaveLength(54);
    expect(new Set(inventory.entries.map((entry) => entry.printedCode)).size).toBe(54);
  });

  it("preserves exact manufacturer strings and family groupings", () => {
    const byFamily = new Map<string, string[]>();
    for (const entry of inventory.entries) {
      const values = byFamily.get(entry.printedFamily) ?? [];
      values.push(entry.printedCode);
      byFamily.set(entry.printedFamily, values);
    }
    expect(byFamily.get("Sweet Natural")).toEqual(["1", "3", "4", "5", "6", "7", "8", "9"]);
    expect(byFamily.get("Matt Ash Natural")).toEqual(["5.01", "6.01", "7.01", "8.01"]);
    expect(byFamily.get("Mocha")).toEqual(["4.8MK", "5.8MK", "6.8MK", "7.8MK"]);
    expect(byFamily.get("Sweet Toners")).toEqual(["911", "923", "907"]);
  });

  it("does not infer chemistry, current revision, market applicability, or execution authority", () => {
    expect(inventory.source.artifactSha256).toBeNull();
    expect(inventory.source.revisionStatus).toBe("unknown");
    expect(inventory.source.marketApplicability).toEqual([]);
    expect(inventory.transcriptionStatus).toBe("assistant_transcribed_unreviewed");
    expect(inventory.entries.every((entry) => entry.executionStatus === "not_executable")).toBe(true);
  });
});
