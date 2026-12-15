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
        ? "High porosity can increase pigment uptake and deposit intensity. Reduce the intense reflection by blending it with the same-level natural shade."
        : "Low porosity can resist color penetration. Keep the intense reflection dominant while adding a smaller same-level natural portion."
    });
    adjustedFormula.push({
      code: naturalCode,
      fraction: multiplyFractions(component.fraction, naturalFraction),
      explanation: porosity === "HIGH"
        ? "The natural component reduces intense pigment concentration and helps limit excessive deposit on highly porous hair."
        : "The natural component maintains level depth while the intense reflection remains dominant on low-porosity hair."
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
    { rule: "CATALOG_ONLY", detail: "All shade codes must come directly from the Elgon Moda&Styling catalog." },
    { rule: "REEL_ISOLATION", detail: "Instagram examples are excluded from shade selection, calculations, and formula generation." },
  ];

  const currentRaw = input.currentHairColor.trim();
  const targetRaw = input.targetColor.trim();
  if (!currentRaw || !targetRaw) {
    return blocked("BLOCKED - NO VALID DERIVATION: Current hair color and target color are required.", trace);
  }

  if (currentRaw.includes("/") && !catalogHas(currentRaw)) {
    trace.push({ rule: "CURRENT_SHADE_CATALOG_CHECK", detail: `Current shade code ${currentRaw} is not listed in the Moda&Styling catalog.` });
    return blocked("NOT IN CATALOG", trace);
  }

  const currentLevel = parseLevel(currentRaw);
  if (currentLevel === null) {
    return blocked("BLOCKED - NO VALID DERIVATION: The current hair level could not be determined from a valid input.", trace);
  }

  if (!Number.isFinite(input.greyPercentage) || input.greyPercentage < 0 || input.greyPercentage > 100) {
    return blocked("BLOCKED - NO VALID DERIVATION: Grey percentage must be between 0 and 100.", trace);
  }

  if (input.porosity === "UNKNOWN") {
    trace.push({ rule: "POROSITY_GATE", detail: "Porosity is UNKNOWN; a safe adjustment cannot be selected." });
    return blocked("BLOCKED - NO VALID DERIVATION: Porosity is unknown, so no chemical adjustment will be guessed.", trace);
  }
  trace.push({
    rule: "POROSITY_GATE",
    detail: input.porosity === "NORMAL"
      ? "NORMAL porosity requires no porosity adjustment."
      : `Porosity is ${input.porosity}; only intense reflections /55, /555, and /44 are eligible for adjustment.`,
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
      trace.push({ rule: "TARGET_CATALOG_CHECK", detail: `Target shade code ${targetRaw} is not listed in the catalog.` });
      return blocked("NOT IN CATALOG", trace);
    }
    return blocked("BLOCKED - NO VALID DERIVATION: The target level format is invalid or its depth cannot be parsed.", trace);
  }

  if (fractionalReflectionTarget && input.greyPercentage > 0) {
    return blocked(
      "BLOCKED - NO VALID DERIVATION: A fractional reflective target with grey hair is blocked because no approved blend ratio with /00 shades is documented.",
      [...trace, { rule: "GREY_00", detail: "No blend ratio between a fractional reflection and /00 shades has been approved." }],
    );
  }

  // Validate every code that the requested derivation could emit before level-distance gating.
  if (exactTarget) {
    if (input.greyPercentage > 0 && !targetRaw.endsWith("/00")) {
      const naturalCoverageCode = `${targetLevel}/00`;
      if (!catalogHas(naturalCoverageCode)) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required natural coverage code ${naturalCoverageCode} is missing from the catalog.` });
        return blocked("NOT IN CATALOG", trace);
      }
    }
  } else {
    const preflightTarget = parseDecimal(targetRaw) ?? fractionalReflectionTarget;
    if (!preflightTarget) {
      if (targetRaw.includes("/") && !catalogHas(targetRaw)) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Target output code ${targetRaw} is missing from the catalog.` });
        return blocked("NOT IN CATALOG", trace);
      }
      return blocked("BLOCKED - NO VALID DERIVATION: The target is neither a catalog shade nor a valid numeric level.", trace);
    }

    if (preflightTarget.numerator === 0) {
      const outputCode = input.greyPercentage > 0
        ? `${preflightTarget.whole}/00`
        : String(preflightTarget.whole);
      if (!catalogHas(outputCode)) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required output code ${outputCode} is missing from the catalog.` });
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
          detail: `Required output codes are unavailable: ${missingCodes.join(", ") || "the codes are not in the Naturals family"}.`,
        });
        return blocked("NOT IN CATALOG", trace);
      }
    }
  }

  const liftDifference = currentLevel - targetLevel;
  trace.push({ rule: "LEVEL_DISTANCE", detail: `Current level ${currentLevel}; target level ${targetLevel}; required lift difference ${liftDifference}.` });
  if (liftDifference > 2) {
    return {
      status: "NEEDS LIGHTENING FIRST",
      formula: null,
      explanation: ["The current hair level is more than two levels lighter than the target. A separate lightening assessment is required."],
      trace: [...trace, { rule: "LIGHTENING_REQUIRED", detail: "The level difference exceeds two levels; use a separate lightening assessment before deriving a color." }],
      approvedForFormulaExecution: false,
      trainingExamplesUsedForCalculation: false,
    };
  }

  if (exactTarget) {
    if (input.greyPercentage > 0 && !targetRaw.endsWith("/00")) {
      const naturalCoverageCode = `${targetLevel}/00`;
      if (!catalogHas(naturalCoverageCode)) {
        trace.push({ rule: "GREY_00", detail: `Natural coverage code ${naturalCoverageCode} is missing from the catalog.` });
        return blocked("NOT IN CATALOG", trace);
      }
      if (targetRaw === String(targetLevel)) {
        return {
          status: "DIRECT_MATCH",
          formula: [{
            code: naturalCoverageCode,
            fraction: { numerator: 1, denominator: 1 },
            explanation: "The catalog contains the natural /00 shade at the requested level. No undocumented blending ratio has been added.",
          }],
          explanation: ["A direct /00 natural shade was selected for grey coverage."],
          trace: [...trace, { rule: "GREY_00", detail: `Selected ${naturalCoverageCode} from the catalog at the matching level.` }],
          approvedForFormulaExecution: false,
          trainingExamplesUsedForCalculation: false,
        };
      }
      return blocked(
        "BLOCKED - NO VALID DERIVATION: The target is a reflective shade and grey is present. The /00 rule does not specify a blend ratio, so none will be invented.",
        `The catalog contains ${naturalCoverageCode}, but no approved blend ratio with ${targetRaw} is available.`,
        [...trace, { rule: "GREY_00", detail: `The catalog contains ${naturalCoverageCode}, but no approved blend ratio with ${targetRaw} is available.` }],
      );
    }
    const adjusted = adjustIntensiveReflectionForPorosity([{
      code: targetRaw,
      fraction: { numerator: 1, denominator: 1 },
      explanation: "The requested shade code is listed exactly in the Moda&Styling catalog.",
    }], input.porosity);
    if (adjusted.missingNaturalCode) {
      trace.push({ rule: "POROSITY_CATALOG_CHECK", detail: `Natural shade code ${adjusted.missingNaturalCode}, required to balance the intense reflection, is not listed in the catalog.` });
      return blocked("NOT IN CATALOG", trace);
    }
    if (adjusted.adjusted) {
      trace.push({
        rule: "POROSITY_INTENSIVE_REFLECTION",
        detail: input.porosity === "HIGH"
          ? "High porosity increases the risk of rapid pigment uptake and heavy deposit. Blend the intense reflection with the same-level natural shade to reduce over-saturation or darkening."
          : "Low porosity can resist pigment entry. A larger share of the intense reflection helps maintain visible reflect.",
      });
    }
    return {
      status: "DIRECT_MATCH",
      formula: adjusted.formula,
      explanation: adjusted.adjusted
        ? [input.porosity === "HIGH"
            ? "High porosity can increase pigment uptake and deposit intensity; the intense reflection was balanced with the same-level natural shade."
            : "Low porosity can resist color penetration; the intense reflection remains the larger share to support a visible reflection."]
        : ["The requested shade matches a code listed in the Moda&Styling catalog."],
      trace: [...trace, { rule: "DIRECT_CATALOG_MATCH", detail: `Found ${targetRaw} as an exact code in the catalog.` }],
      approvedForFormulaExecution: false,
      trainingExamplesUsedForCalculation: false,
    };
  }

  const parsedTarget = parseDecimal(targetRaw) ?? fractionalReflectionTarget;
  if (!parsedTarget) {
    return blocked("BLOCKED - NO VALID DERIVATION: The target is neither a catalog shade nor a valid numeric level.", trace);
  }

  const fractionalPart = parsedTarget.numerator / parsedTarget.denominator;
  if (fractionalPart === 0) {
    const naturalCode = String(parsedTarget.whole);
    const chosenCode = fractionalReflectionTarget
      ? `${naturalCode}/${fractionalReflectionTarget.reflection}`
      : input.greyPercentage > 0 ? `${naturalCode}/00` : naturalCode;
    if (!catalogHas(chosenCode)) {
      trace.push({ rule: "TARGET_CATALOG_CHECK", detail: `Selected shade code ${chosenCode} is missing from the catalog.` });
      return blocked("NOT IN CATALOG", trace);
    }
    return {
      status: "DIRECT_MATCH",
      formula: [{
        code: chosenCode,
        fraction: { numerator: 1, denominator: 1 },
        explanation: input.greyPercentage > 0
          ? "The catalogued /00 natural shade was selected because grey is present."
          : "The catalogued natural shade matches the requested whole-number level.",
      }],
      explanation: ["A whole-number target level requires no interpolation between adjacent levels."],
      trace: [...trace, { rule: input.greyPercentage > 0 ? "GREY_00" : "DIRECT_NATURAL_LEVEL", detail: `Selected catalog shade ${chosenCode}.` }],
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
    trace.push({ rule: "FRACTIONAL_LEVEL_CATALOG_CHECK", detail: `Required fractional-level shades are unavailable: ${missing.join(", ") || "the shades are not in the Naturals family"}.` });
    return blocked("NOT IN CATALOG", trace);
  }

  const formula: ChemicalBrainComponent[] = [
    {
      code: lowerCode,
      fraction: lowerFraction,
      explanation: `The lower adjacent level is ${lowerLevel}; its fraction ${lowerFraction.numerator}/${lowerFraction.denominator} contributes to the requested target depth.`,
    },
    {
      code: upperCode,
      fraction: upperFraction,
      explanation: input.greyPercentage > 0
        ? `The upper adjacent level is ${upperLevel} in the natural /00 family for grey coverage; its fraction ${upperFraction.numerator}/${upperFraction.denominator} completes the target depth.`
        : `The upper adjacent level is ${upperLevel}; its fraction ${upperFraction.numerator}/${upperFraction.denominator} completes the requested target depth.`,
    },
  ];

  const porosityAdjusted = adjustIntensiveReflectionForPorosity(formula, input.porosity);
  if (porosityAdjusted.missingNaturalCode) {
    trace.push({ rule: "POROSITY_CATALOG_CHECK", detail: `Natural shade code ${porosityAdjusted.missingNaturalCode}, required to balance an intense reflection, is not listed in the catalog.` });
    return blocked("NOT IN CATALOG", trace);
  }

  trace.push({
    rule: "FRACTIONAL_LEVEL_INTERPOLATION",
    detail: `Target ${targetRaw} is interpolated between catalog shades ${lowerCode} and ${upperCode} using exact reduced fractions while preserving the requested reflection.`,
  });
  if (porosityAdjusted.adjusted) {
    trace.push({
      rule: "POROSITY_INTENSIVE_REFLECTION",
      detail: input.porosity === "HIGH"
        ? "High porosity adjustment: each intense-reflection component is reduced to one half and balanced with one half of the same-level natural shade."
        : "Low porosity adjustment: three quarters of each intense-reflection component are retained, with one quarter of the same-level natural shade.",
    });
  }
  if (input.greyPercentage > 0) {
    trace.push({ rule: "GREY_00", detail: "Catalogued /00 shades were used because grey is present; no additional grey blend ratio was invented." });
  }
  return {
    status: "DERIVED_FRACTIONAL_LEVEL",
    formula: porosityAdjusted.formula,
    explanation: [
      "The result uses mathematical interpolation between adjacent catalog levels. For fractional reflective targets, both components retain the same reflection.",
      ...(porosityAdjusted.adjusted
        ? [input.porosity === "HIGH"
            ? "High porosity can increase pigment uptake and deposit; intense reflections are balanced with natural shades to reduce excessive saturation or darkening."
            : "Low porosity can resist color penetration; the intense reflection remains dominant to support visible reflect."]
        : ["No porosity adjustment is applied to non-intense reflections or to normal porosity."]),
      ...(input.greyPercentage > 0 ? ["Catalogued /00 shades were selected because grey is present; no separate grey blend ratio was added."] : []),
    ],
    trace,
    approvedForFormulaExecution: false,
    trainingExamplesUsedForCalculation: false,
  };
}
