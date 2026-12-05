import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const checklist = readFileSync(
  resolve(process.cwd(), "docs/ELGON_MANUFACTURER_CONFIRMATION_CHECKLIST.md"),
  "utf8"
);

describe("Elgon manufacturer confirmation checklist", () => {
  it("covers all ten products in the official professional directory", () => {
    for (const product of [
      "MODA&STYLING",
      "LUMINUANCE",
      "TONALIGHT",
      "GET THE COLOR",
      "GET THE COLOR DOLCE",
      "10 MIN",
      "OXI-CREAM",
      "TONACTIVATOR",
      "SCALP CLEANSER",
      "ULTRA SILVER SHAMPOO"
    ]) {
      expect(checklist).toContain(product);
    }
  });

  it("retains official product-page source identifiers for each line", () => {
    for (const sourceId of [
      "SRC-ELGON-MODA-EN-PRODUCT-PAGE",
      "SRC-ELGON-LUMINUANCE-EN-PAGE",
      "SRC-ELGON-TONALIGHT-EN-PAGE",
      "SRC-ELGON-GET-THE-COLOR-EN-PAGE",
      "SRC-ELGON-GET-THE-COLOR-DOLCE-EN-PAGE",
      "SRC-ELGON-10MIN-EN-PAGE",
      "SRC-ELGON-OXI-CREAM-EN-PAGE",
      "SRC-ELGON-TONACTIVATOR-IT-PAGE",
      "SRC-ELGON-SCALP-CLEANSER-EN-PAGE",
      "SRC-ELGON-ULTRA-SILVER-EN-PAGE"
    ]) {
      expect(checklist).toContain(sourceId);
    }
  });

  it("does not imply a request was sent or authorize formula execution", () => {
    expect(checklist).toContain("No request has been sent");
    expect(checklist).toContain("Do not send");
    expect(checklist).toContain("APPROVED_FOR_FORMULA_EXECUTION = false");
    expect(checklist).toContain("formulaGenerationAllowed = false");
    expect(checklist).toContain("chemicalExecutionAllowed = false");
  });

  it("keeps the Dolce chart misdirection and PPD conflicts explicit", () => {
    expect(checklist).toContain("resolves to a MODA&STYLING PDF");
    expect(checklist).toContain("p-PHENYLENEDIAMINE");
    expect(checklist).toContain("N,N-BIS(2-HYDROXYETHYL)-P-PHENYLENEDIAMINE SULFATE");
  });
});
