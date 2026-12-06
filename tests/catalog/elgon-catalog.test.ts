import { describe, expect, it } from "vitest";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };

const printedCatalogCodes = [
  "1", "3", "4", "5", "6", "7", "8", "9", "10",
  "5/00", "6/00", "7/00", "8/00", "9/00", "10/00",
  "5/1", "6/1", "7/1", "8/1", "9/1", "8/17", "9/17", "10/17",
  "1/11", "5/11", "6/11", "7/11", "8/11", "9/11",
  "5/9", "6/9", "7/9", "8/9", "9/9",
  "8/27", "9/27", "10/27", "6/38", "7/38", "10/38",
  "8/31", "9/31", "10/31",
  "4/3", "5/3", "6/3", "7/3", "8/3", "9/3", "10/23",
  "4/85", "5/85", "6/85", "7/85", "5/82", "7/82",
  "4/88", "5/88", "6/88", "7/88", "4/81", "5/81", "6/81", "7/81", "9/81",
  "6/4", "7/44", "6/41", "7/43", "8/34", "9/42",
  "5/5", "6/5", "5/555", "6/55", "7/55", "6/57",
  "5/6", "5/61", "4/7", "6/7", "12/0", "12/1", "12/11", "12/13", "12/17",
  "12/72", "901", "977",
  "10/105", "10/107", "10/011", "10/112", "10/18", "10/71",
  "0/0", "BLUE", "ANTI-RED", "ORANGE", "RED", "VIOLET"
];

describe("Elgon Moda&Styling Italy visual catalog inventory", () => {
  it("preserves all 101 printed catalog labels without claiming count reconciliation", () => {
    expect(catalog.entries).toHaveLength(101);
    expect(catalog.manufacturerDeclaredNuanceCount).toBe(101);
    expect(catalog.countReconciliationStatus).toBe("unresolved");
  });

  it("classifies the six labels in the printed correctors section separately", () => {
    const shades = catalog.entries.filter((entry) => entry.entryType === "shade");
    const auxiliary = catalog.entries.filter((entry) => entry.entryType === "auxiliary_color_product");
    expect(shades).toHaveLength(95);
    expect(auxiliary.map((entry) => entry.code)).toEqual([
      "0/0", "BLUE", "ANTI-RED", "ORANGE", "RED", "VIOLET"
    ]);
  });

  it("matches every printed catalog label in chart order", () => {
    expect(catalog.entries.map((entry) => entry.code)).toEqual(printedCatalogCodes);
  });

  it("preserves source provenance and a locator for every entry", () => {
    expect(catalog.source.sha256).toBe("c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e");
    expect(catalog.source.revisionStatus).toBe("unknown");
    expect(catalog.entries.every((entry) => entry.sourceLocator.trim().length > 0)).toBe(true);
  });


  it("places 7/88 in Ash Brown as printed on PDF page 7", () => {
    const shade = catalog.entries.find((entry) => entry.code === "7/88");
    expect(shade).toMatchObject({
      entryType: "shade",
      family: "Ash Brown",
      sourceLocator: "PDF page 7, swatch label",
      verificationStatus: "visually_checked"
    });
  });

  it("preserves unique printed labels", () => {
    const codes = catalog.entries.map((entry) => entry.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("keeps every imported entry out of executable verification state", () => {
    expect(catalog.verificationStatus).toBe("in_review");
    expect(catalog.entries.every((entry) => entry.verificationStatus === "visually_checked")).toBe(true);
  });
  it("structurally reconciles 101 printed labels as 95 shades plus six auxiliary correctors", () => {
    expect(catalog.printedLabelCount).toBe(101);
    expect(catalog.shadeEntryCount).toBe(95);
    expect(catalog.auxiliaryColorProductCount).toBe(6);
    expect(catalog.structuralLabelCountStatus).toBe("reconciled");
    expect(catalog.manufacturerDeclaredNuanceInterpretation).toBe("unresolved");
    expect(catalog.entries.filter((entry) => entry.entryType === "shade")).toHaveLength(95);
    expect(catalog.entries.filter((entry) => entry.entryType === "auxiliary_color_product")).toHaveLength(6);
  });

});
