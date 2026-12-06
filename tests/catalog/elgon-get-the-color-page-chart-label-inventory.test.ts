import { describe, expect, it } from "vitest";
import inventory from "../../data/elgon/get-the-color/page-chart-label-inventory.json" with { type: "json" };

describe("Elgon GET THE COLOR chart PDF text-label inventory", () => {
  it("records 74 unique printed labels without promoting the ambiguous token", () => {
    expect(inventory.printedLabelCount).toBe(74);
    expect(inventory.entries).toHaveLength(74);
    expect(new Set(inventory.entries.map((entry) => entry.printedLabel)).size).toBe(74);
    expect(inventory.entries.filter((entry) => entry.labelKind === "shade_code")).toHaveLength(73);
    expect(inventory.entries.filter((entry) => entry.labelKind === "ambiguous_printed_token")).toHaveLength(1);
    expect(inventory.unresolvedPrintedLabels).toEqual(["102"]);
  });

  it("preserves the literal unresolved token and non-executable status", () => {
    const ambiguous = inventory.entries.find((entry) => entry.printedLabel === "102");
    expect(ambiguous).toMatchObject({
      labelKind: "ambiguous_printed_token",
      pageNumber: 11,
      transcriptionStatus: "assistant_pdf_text_extracted_unreviewed",
      executionStatus: "not_executable"
    });
    expect(inventory.source.artifactSha256).toBeNull();
    expect(inventory.source.revisionStatus).toBe("unknown");
    expect(inventory.source.marketApplicability).toEqual([]);
  });
});
