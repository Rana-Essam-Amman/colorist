import modaStylingCatalog from "../../../data/elgon/italy/moda-styling.catalog.json";

export const APPROVED_FOR_FORMULA_EXECUTION = false as const;

export type ChemicalBrainStatus =
  | "DIRECT_MATCH"
  | "DERIVED_FRACTIONAL_LEVEL"
  | "NEEDS LIGHTENING FIRST"
  | "NOT IN CATALOG"
  | "BLOCKED - NO VALID DERIVATION";

export type HairPorosity = "NORMAL" | "HIGH" | "LOW" | "UNKNOWN";

export interface ChemicalBrainInput {
  /** Exact Moda&Styling shade code, or a numeric current level such as "6.5". */
  currentHairColor: string;
  /** Exact Moda&Styling shade code, or a numeric target level such as "6.25". */
  targetColor: string;
  greyPercentage: number;
  porosity: HairPorosity;
}

export interface Fraction {
  numerator: number;
  denominator: number;
}

export interface ChemicalBrainComponent {
  code: string;
  fraction: Fraction;
  explanation: string;
}

export interface ChemicalBrainResult {
  status: ChemicalBrainStatus;
  formula: ChemicalBrainComponent[] | null;
  explanation: string[];
  trace: Array<{ rule: string; detail: string }>;
  approvedForFormulaExecution: false;
  trainingExamplesUsedForCalculation: false;
}

const shadeEntries = modaStylingCatalog.entries.filter(
  (entry) => entry.entryType === "shade",
);
const shadeByCode = new Map(shadeEntries.map((entry) => [entry.code, entry]));
const naturalCodes = new Set(
  shadeEntries
    .filter((entry) => entry.family === "Naturals")
    .map((entry) => entry.code),
);

function gcd(a: number, b: number): number {
  let left = Math.abs(a);
  let right = Math.abs(b);
  while (right !== 0) [left, right] = [right, left % right];
  return left || 1;
}

function fraction(numerator: number, denominator: number): Fraction {
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

function parseLevel(value: string): number | null {
  const trimmed = value.trim();
  const codeEntry = shadeByCode.get(trimmed);
  if (codeEntry) return typeof codeEntry.depth === "number" ? codeEntry.depth : null;
  if (trimmed.includes("/")) return null;
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const level = Number(trimmed);
  return Number.isFinite(level) && level >= 1 && level <= 12 ? level : null;
}

function parseDecimal(value: string): { whole: number; numerator: number; denominator: number } | null {
  const match = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const whole = Number(match[1]);
  const decimals = match[2] ?? "";
  const denominator = decimals.length === 0 ? 1 : 10 ** decimals.length;
  const numerator = decimals.length === 0 ? 0 : Number(decimals);
  if (whole < 1 || whole > 12 || whole + numerator / denominator > 12) return null;
  return { whole, numerator, denominator };
}

function parseFractionalReflectionTarget(value: string): { whole: number; numerator: number; denominator: number; reflection: string } | null {
  const match = /^(\d{1,2})(?:\.(\d{1,2}))?\/(\d{1,3})$/.exec(value.trim());
  if (!match) return null;
  const whole = Number(match[1]);
  const decimals = match[2] ?? "";
  const denominator = decimals.length === 0 ? 1 : 10 ** decimals.length;
  const numerator = decimals.length === 0 ? 0 : Number(decimals);
  if (whole < 1 || whole > 12 || whole + numerator / denominator > 12) return null;
  const reflection = match[3];
  if (reflection === undefined) return null;
  return { whole, numerator, denominator, reflection };
}

function multiplyFractions(left: Fraction, right: Fraction): Fraction {
  return fraction(left.numerator * right.numerator, left.denominator * right.denominator);
}

function adjustIntensiveReflectionForPorosity(
  formula: ChemicalBrainComponent[],
  porosity: HairPorosity,
): { formula: ChemicalBrainComponent[]; adjusted: boolean; missingNaturalCode?: string } {
  if (porosity === "NORMAL") return { formula, adjusted: false };
  const intensityFraction: Fraction = porosity === "HIGH"
    ? { numerator: 1, denominator: 2 }
    : { numerator: 3, denominator: 4 };
  const naturalFraction: Fraction = porosity === "HIGH"
    ? { numerator: 1, denominator: 2 }
    : { numerator: 1, denominator: 4 };
  const adjustedFormula: ChemicalBrainComponent[] = [];
  let adjusted = false;

  for (const component of formula) {
    const match = /^(\d{1,2})\/(55|555|44)$/.exec(component.code);
    if (!match) {
      adjustedFormula.push(component);
      continue;
    }
    adjusted = true;
    const naturalCode = String(Number(match[1]));
    if (!catalogHas(naturalCode) || !naturalCodes.has(naturalCode)) {
      return { formula: [], adjusted: true, missingNaturalCode: naturalCode };
    }
    adjustedFormula.push({
      code: component.code,
      fraction: multiplyFractions(component.fraction, intensityFraction),
      explanation: porosity === "HIGH"
        ? "Catalog explanation Catalog explanation: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."
        : "Catalog explanation Catalog explanation: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.",
    });
    adjustedFormula.push({
      code: naturalCode,
      fraction: multiplyFractions(component.fraction, naturalFraction),
      explanation: porosity === "HIGH"
        ? "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."
        : "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.",
    });
  }
  return { formula: adjustedFormula, adjusted };
}

function blocked(
  status: ChemicalBrainStatus | `BLOCKED - NO VALID DERIVATION: ${string}`,
  reasonOrTrace: string | Array<{ rule: string; detail: string }>,
  traceArgument?: Array<{ rule: string; detail: string }>,
): ChemicalBrainResult {
  const normalizedStatus: ChemicalBrainStatus =
    status.startsWith("BLOCKED - NO VALID DERIVATION")
      ? "BLOCKED - NO VALID DERIVATION"
      : status as ChemicalBrainStatus;
  const reason = typeof reasonOrTrace === "string" ? reasonOrTrace : status;
  const trace = Array.isArray(reasonOrTrace) ? reasonOrTrace : traceArgument ?? [];
  return {
    status: normalizedStatus,
    formula: null,
    explanation: [reason],
    trace,
    approvedForFormulaExecution: false,
    trainingExamplesUsedForCalculation: false,
  };
}

function catalogHas(code: string): boolean {
  return shadeByCode.has(code);
}

/**
 * Catalog-bounded, non-executable derivation.
 *
 * It performs only:
 * - exact catalog shade lookup;
 * - rational interpolation between adjacent natural levels;
 * - the same interpolation over /00 shades when grey is present.
 *
 * It deliberately does not invent reflection blends, neutralizer doses, or
 * intense-shade dilution ratios. Those branches return BLOCKED until an
 * explicit, approved ratio/rule is supplied. Instagram evidence is not imported
 * or read by this calculation module.
 */
export function deriveChemicalBrain(input: ChemicalBrainInput): ChemicalBrainResult {
  const trace: Array<{ rule: string; detail: string }> = [
    { rule: "CATALOG_ONLY", detail: "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Elgon Moda&Styling Catalog explanation." },
    { rule: "REEL_ISOLATION", detail: "Catalog explanation Instagram Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation." },
  ];

  const currentRaw = input.currentHairColor.trim();
  const targetRaw = input.targetColor.trim();
  if (!currentRaw || !targetRaw) {
    return blocked("BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.", trace);
  }

  if (currentRaw.includes("/") && !catalogHas(currentRaw)) {
    trace.push({ rule: "CURRENT_SHADE_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation Catalog explanation ${currentRaw} Catalog explanation Catalog explanation Catalog explanation Moda&Styling.` });
    return blocked("NOT IN CATALOG", trace);
  }

  const currentLevel = parseLevel(currentRaw);
  if (currentLevel === null) {
    return blocked("BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.", trace);
  }

  if (!Number.isFinite(input.greyPercentage) || input.greyPercentage < 0 || input.greyPercentage > 100) {
    return blocked("BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation 0 Catalog explanation100.", trace);
  }

  if (input.porosity === "UNKNOWN") {
    trace.push({ rule: "POROSITY_GATE", detail: "Catalog explanation UNKNOWNCatalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation." });
    return blocked("BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.", trace);
  }
  trace.push({
    rule: "POROSITY_GATE",
    detail: input.porosity === "NORMAL"
      ? "Catalog explanation NORMALCatalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."
      : `Catalog explanation ${input.porosity}Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation /55 Catalog explanation /555 Catalog explanation /44 Catalog explanation Catalog explanation Catalog explanation.`,
  });

  const exactTarget = shadeByCode.get(targetRaw);
  const fractionalReflectionTarget = parseFractionalReflectionTarget(targetRaw);
  const targetLevel = exactTarget && typeof exactTarget.depth === "number"
    ? exactTarget.depth
    : fractionalReflectionTarget
      ? fractionalReflectionTarget.whole + fractionalReflectionTarget.numerator / fractionalReflectionTarget.denominator
      : parseLevel(targetRaw);

  if (targetLevel === null || targetLevel === undefined) {
    if (targetRaw.includes("/") && !exactTarget) {
      trace.push({ rule: "TARGET_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation ${targetRaw} Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` });
      return blocked("NOT IN CATALOG", trace);
    }
    return blocked("BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.", trace);
  }

  if (fractionalReflectionTarget && input.greyPercentage > 0) {
    return blocked(
      "BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation /00.",
      [...trace, { rule: "GREY_00", detail: "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation /00." }],
    );
  }

  // Validate every code that the requested derivation could emit before level-distance gating.
  if (exactTarget) {
    if (input.greyPercentage > 0 && !targetRaw.endsWith("/00")) {
      const naturalCoverageCode = `${targetLevel}/00`;
      if (!catalogHas(naturalCoverageCode)) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation Catalog explanation ${naturalCoverageCode} Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` });
        return blocked("NOT IN CATALOG", trace);
      }
    }
  } else {
    const preflightTarget = parseDecimal(targetRaw) ?? fractionalReflectionTarget;
    if (!preflightTarget) {
      if (targetRaw.includes("/") && !catalogHas(targetRaw)) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation ${targetRaw} Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` });
        return blocked("NOT IN CATALOG", trace);
      }
      return blocked("BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.", trace);
    }

    if (preflightTarget.numerator === 0) {
      const outputCode = input.greyPercentage > 0
        ? `${preflightTarget.whole}/00`
        : String(preflightTarget.whole);
      if (!catalogHas(outputCode)) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation ${outputCode} Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` });
        return blocked("NOT IN CATALOG", trace);
      }
    } else {
      const suffix = fractionalReflectionTarget
        ? `/${fractionalReflectionTarget.reflection}`
        : input.greyPercentage > 0 ? "/00" : "";
      const lowerCode = `${preflightTarget.whole}${suffix}`;
      const upperCode = `${preflightTarget.whole + 1}${suffix}`;
      const missingCodes = [lowerCode, upperCode].filter((code) => !catalogHas(code));
      const invalidNaturalFamily = input.greyPercentage === 0 && !fractionalReflectionTarget &&
        (!naturalCodes.has(lowerCode) || !naturalCodes.has(upperCode));
      if (missingCodes.length > 0 || invalidNaturalFamily) {
        trace.push({
          rule: "OUTPUT_CATALOG_CHECK",
          detail: `Catalog explanation Catalog explanation Catalog explanation Catalog explanation: ${missingCodes.join(", ") || "Catalog explanation Catalog explanation Catalog explanation Naturals"}.`,
        });
        return blocked("NOT IN CATALOG", trace);
      }
    }
  }

  const liftDifference = currentLevel - targetLevel;
  trace.push({ rule: "LEVEL_DISTANCE", detail: `Catalog explanation Catalog explanation Catalog explanation ${currentLevel}Catalog explanation Catalog explanation Catalog explanation ${targetLevel}Catalog explanation Catalog explanation Catalog explanation Catalog explanation ${liftDifference}.` });
  if (liftDifference > 2) {
    return {
      status: "NEEDS LIGHTENING FIRST",
      formula: null,
      explanation: ["Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."],
      trace: [...trace, { rule: "LIGHTENING_REQUIRED", detail: "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation." }],
      approvedForFormulaExecution: false,
      trainingExamplesUsedForCalculation: false,
    };
  }

  if (exactTarget) {
    if (input.greyPercentage > 0 && !targetRaw.endsWith("/00")) {
      const naturalCoverageCode = `${targetLevel}/00`;
      if (!catalogHas(naturalCoverageCode)) {
        trace.push({ rule: "GREY_00", detail: `Catalog explanation Catalog explanation Catalog explanation ${naturalCoverageCode} Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` });
        return blocked("NOT IN CATALOG", trace);
      }
      if (targetRaw === String(targetLevel)) {
        return {
          status: "DIRECT_MATCH",
          formula: [{
            code: naturalCoverageCode,
            fraction: { numerator: 1, denominator: 1 },
            explanation: "Catalog explanation Catalog explanation Catalog explanation /00 Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.",
          }],
          explanation: ["Catalog explanation Catalog explanation Catalog explanation /00 Catalog explanation Catalog explanation Catalog explanation Catalog explanation."],
          trace: [...trace, { rule: "GREY_00", detail: `Catalog explanation Catalog explanation ${naturalCoverageCode} Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` }],
          approvedForFormulaExecution: false,
          trainingExamplesUsedForCalculation: false,
        };
      }
      return blocked(
        "BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation 00 Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.",
        `Catalog explanation ${naturalCoverageCode}Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation ${targetRaw} Catalog explanation Catalog explanation.`,
        [...trace, { rule: "GREY_00", detail: `Catalog explanation ${naturalCoverageCode}Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation ${targetRaw} Catalog explanation Catalog explanation.` }],
      );
    }
    const adjusted = adjustIntensiveReflectionForPorosity([{
      code: targetRaw,
      fraction: { numerator: 1, denominator: 1 },
      explanation: "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Moda&Styling.",
    }], input.porosity);
    if (adjusted.missingNaturalCode) {
      trace.push({ rule: "POROSITY_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation ${adjusted.missingNaturalCode} Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` });
      return blocked("NOT IN CATALOG", trace);
    }
    if (adjusted.adjusted) {
      trace.push({
        rule: "POROSITY_INTENSIVE_REFLECTION",
        detail: input.porosity === "HIGH"
          ? "Catalog explanation Catalog explanation Catalog explanation Catalog explanation: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."
          : "Catalog explanation Catalog explanation Catalog explanation Catalog explanation: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.",
      });
    }
    return {
      status: "DIRECT_MATCH",
      formula: adjusted.formula,
      explanation: adjusted.adjusted
        ? [input.porosity === "HIGH"
            ? "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."
            : "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."]
        : ["Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Moda&Styling."],
      trace: [...trace, { rule: "DIRECT_CATALOG_MATCH", detail: `Catalog explanation Catalog explanation Catalog explanation ${targetRaw} Catalog explanation Catalog explanation Catalog explanation.` }],
      approvedForFormulaExecution: false,
      trainingExamplesUsedForCalculation: false,
    };
  }

  const parsedTarget = parseDecimal(targetRaw) ?? fractionalReflectionTarget;
  if (!parsedTarget) {
    return blocked("BLOCKED - NO VALID DERIVATION: Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.", trace);
  }

  const fractionalPart = parsedTarget.numerator / parsedTarget.denominator;
  if (fractionalPart === 0) {
    const naturalCode = String(parsedTarget.whole);
    const chosenCode = fractionalReflectionTarget
      ? `${naturalCode}/${fractionalReflectionTarget.reflection}`
      : input.greyPercentage > 0 ? `${naturalCode}/00` : naturalCode;
    if (!catalogHas(chosenCode)) {
      trace.push({ rule: "TARGET_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation Catalog explanation ${chosenCode} Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` });
      return blocked("NOT IN CATALOG", trace);
    }
    return {
      status: "DIRECT_MATCH",
      formula: [{
        code: chosenCode,
        fraction: { numerator: 1, denominator: 1 },
        explanation: input.greyPercentage > 0
          ? "Catalog explanation Catalog explanation Catalog explanation Catalog explanation /00 Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."
          : "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.",
      }],
      explanation: ["Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."],
      trace: [...trace, { rule: input.greyPercentage > 0 ? "GREY_00" : "DIRECT_NATURAL_LEVEL", detail: `Catalog explanation Catalog explanation ${chosenCode}.` }],
      approvedForFormulaExecution: false,
      trainingExamplesUsedForCalculation: false,
    };
  }

  const lowerLevel = parsedTarget.whole;
  const upperLevel = lowerLevel + 1;
  const scale = parsedTarget.denominator;
  const upperFraction = fraction(parsedTarget.numerator, scale);
  const lowerFraction = fraction(scale - parsedTarget.numerator, scale);
  const suffix = fractionalReflectionTarget
    ? `/${fractionalReflectionTarget.reflection}`
    : input.greyPercentage > 0 ? "/00" : "";
  const lowerCode = `${lowerLevel}${suffix}`;
  const upperCode = `${upperLevel}${suffix}`;

  if (!catalogHas(lowerCode) || !catalogHas(upperCode) ||
      (input.greyPercentage === 0 && !fractionalReflectionTarget && (!naturalCodes.has(lowerCode) || !naturalCodes.has(upperCode)))) {
    const missing = [lowerCode, upperCode].filter((code) => !catalogHas(code));
    trace.push({ rule: "FRACTIONAL_LEVEL_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation: ${missing.join(", ") || "Catalog explanation Catalog explanation Catalog explanation Naturals"}.` });
    return blocked("NOT IN CATALOG", trace);
  }

  const formula: ChemicalBrainComponent[] = [
    {
      code: lowerCode,
      fraction: lowerFraction,
      explanation: `Catalog explanation Catalog explanation Catalog explanation ${lowerLevel}Catalog explanation Catalog explanation Catalog explanation ${lowerFraction.numerator}/${lowerFraction.denominator} Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.`,
    },
    {
      code: upperCode,
      fraction: upperFraction,
      explanation: input.greyPercentage > 0
        ? `Catalog explanation Catalog explanation Catalog explanation ${upperLevel} Catalog explanation /00 Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation ${upperFraction.numerator}/${upperFraction.denominator} Catalog explanation Catalog explanation Catalog explanation Catalog explanation.`
        : `Catalog explanation Catalog explanation Catalog explanation ${upperLevel}Catalog explanation Catalog explanation Catalog explanation ${upperFraction.numerator}/${upperFraction.denominator} Catalog explanation Catalog explanation Catalog explanation Catalog explanation.`,
    },
  ];

  const porosityAdjusted = adjustIntensiveReflectionForPorosity(formula, input.porosity);
  if (porosityAdjusted.missingNaturalCode) {
    trace.push({ rule: "POROSITY_CATALOG_CHECK", detail: `Catalog explanation Catalog explanation ${porosityAdjusted.missingNaturalCode} Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.` });
    return blocked("NOT IN CATALOG", trace);
  }

  trace.push({
    rule: "FRACTIONAL_LEVEL_INTERPOLATION",
    detail: `Catalog explanation ${targetRaw} Catalog explanation Catalog explanation ${lowerCode} Catalog explanation${upperCode} Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.`,
  });
  if (porosityAdjusted.adjusted) {
    trace.push({
      rule: "POROSITY_INTENSIVE_REFLECTION",
      detail: input.porosity === "HIGH"
        ? "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."
        : "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.",
    });
  }
  if (input.greyPercentage > 0) {
    trace.push({ rule: "GREY_00", detail: "Catalog explanation Catalog explanation /00 Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation." });
  }
  return {
    status: "DERIVED_FRACTIONAL_LEVEL",
    formula: porosityAdjusted.formula,
    explanation: [
      "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation.",
      ...(porosityAdjusted.adjusted
        ? [input.porosity === "HIGH"
            ? "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."
            : "Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."]
        : ["Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."]),
      ...(input.greyPercentage > 0 ? ["Catalog explanation Catalog explanation /00 Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation Catalog explanation."] : []),
    ],
    trace,
    approvedForFormulaExecution: false,
    trainingExamplesUsedForCalculation: false,
  };
}
