import { describe, expect, it } from "vitest";
import { deriveChemicalBrain, APPROVED_FOR_FORMULA_EXECUTION } from "../../src/domain/formula/chemical-brain";
import modaCatalog from "../../data/elgon/italy/moda-styling.catalog.json";

const entries = modaCatalog.entries;
const shades = entries.filter((entry) => entry.entryType === "shade");
const shadeCodes = new Set(shades.map((entry) => entry.code));
const naturalCodes = new Set(
  shades.filter((entry) => entry.family === "Naturals").map((entry) => entry.code),
);

function currentCodeFor(targetCode: string, targetLevel: number): string {
  return shades.find((entry) =>
    entry.code !== targetCode &&
    typeof entry.depth === "number" &&
    entry.depth - targetLevel <= 2
  )?.code ?? "5";
}

function fractionalProbeFor(entry: (typeof entries)[number]) {
  if (entry.entryType !== "shade" || typeof entry.depth !== "number") return null;
  const suffix = entry.family === "Naturals" ? "" : `/${entry.code.split("/")[1]}`;
  for (const lower of [entry.depth - 1, entry.depth]) {
    const upper = lower + 1;
    if (lower < 1 || upper > 12) continue;
    const lowerCode = `${lower}${suffix}`;
    const upperCode = `${upper}${suffix}`;
    if (!shadeCodes.has(lowerCode) || !shadeCodes.has(upperCode)) continue;
    if (entry.family === "Naturals" &&
      (!naturalCodes.has(lowerCode) || !naturalCodes.has(upperCode))) continue;
    const targetColor = `${lower}.5${suffix}`;
    const currentHairColor = currentCodeFor(entry.code, lower + 0.5);
    const result = deriveChemicalBrain({
      currentHairColor,
      targetColor,
      greyPercentage: 0,
      porosity: "NORMAL",
    });
    if (result.status === "DERIVED_FRACTIONAL_LEVEL" &&
      result.formula?.some((component) => component.code === entry.code)) {
      return { targetColor, currentHairColor, result };
    }
  }
  return null;
}

describe("Elgon Moda&Styling complete 101-entry coverage audit", () => {
  it.each(entries)("$code — exact and fractional coverage are recorded", (entry) => {
    const currentHairColor = typeof entry.depth === "number"
      ? currentCodeFor(entry.code, entry.depth)
      : "5";
    const exact = deriveChemicalBrain({
      currentHairColor,
      targetColor: entry.code,
      greyPercentage: 0,
      porosity: "NORMAL",
    });

    if (entry.entryType === "shade" && typeof entry.depth === "number") {
      expect(exact.status, entry.code).toBe("DIRECT_MATCH");
      expect(exact.formula?.some((component) => component.code === entry.code), entry.code).toBe(true);
    } else {
      expect(exact.formula, entry.code).toBeNull();
      expect(exact.status, entry.code).not.toBe("DIRECT_MATCH");
    }

    const fractional = fractionalProbeFor(entry);
    if (fractional) {
      expect(fractional.result.status, entry.code).toBe("DERIVED_FRACTIONAL_LEVEL");
      expect(fractional.result.formula?.some((component) => component.code === entry.code), entry.code).toBe(true);
      for (const component of fractional.result.formula ?? []) {
        expect(shadeCodes.has(component.code), `Unexpected output code ${component.code}`).toBe(true);
      }
    }

    expect(exact.approvedForFormulaExecution).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });

  it("accounts for every catalog entry and preserves the execution safety gate", () => {
    expect(entries).toHaveLength(101);
    expect(shades).toHaveLength(95);
    expect(entries.filter((entry) => entry.entryType !== "shade")).toHaveLength(6);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });
});
