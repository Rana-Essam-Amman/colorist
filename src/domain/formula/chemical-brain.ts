import modaStylingCatalog from "../../../data/elgon/italy/moda-styling.catalog.json";

export const APPROVED_FOR_FORMULA_EXECUTION = false as const;

export type ChemicalBrainStatus =
  | "DIRECT_MATCH"
  | "DERIVED_FRACTIONAL_LEVEL"
  | "NEEDS REPIGMENTATION ASSESSMENT"
  | "NOT IN CATALOG"
  | "BLOCKED - NO VALID DERIVATION";

export type HairPorosity = "NORMAL" | "HIGH" | "LOW" | "UNKNOWN";

export type GreyCoverageStrategy = "FULL_COVERAGE" | "GREY_BLENDING";

export interface ChemicalBrainInput {
  /** Exact Moda&Styling shade code, or a numeric current level such as "6.5". */
  currentHairColor: string;
  /** Exact catalog shade, numeric target level, or fractional reflective target such as "6.5/85". */
  targetColor: string;
  greyPercentage: number;
  porosity: HairPorosity;
  greyCoverageStrategy?: GreyCoverageStrategy | undefined;
  stubbornGrey?: boolean;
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
  trace: Array<{ rule: string; detail: string; sourceBasis?: "CROSS_BRAND_CONSENSUS" }>;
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
const intenseNaturalCodes = new Set(
  shadeEntries
    .filter((entry) => entry.family === "Intense Naturals")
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

function addFractions(left: Fraction, right: Fraction): Fraction {
  return fraction(left.numerator * right.denominator + right.numerator * left.denominator, left.denominator * right.denominator);
}
function mergeChemicalComponents(components: ChemicalBrainComponent[]): ChemicalBrainComponent[] {
  const merged = new Map<string, ChemicalBrainComponent>();
  for (const component of components) {
    const previous = merged.get(component.code);
    if (!previous) merged.set(component.code, component);
    else merged.set(component.code, { code: component.code, fraction: addFractions(previous.fraction, component.fraction), explanation: `${previous.explanation} ${component.explanation}` });
  }
  return [...merged.values()];
}
interface NaturalTargetGreyPlan { targetShare: Fraction; naturalShare: Fraction; naturalCode?: string; fallbackWarning?: string; missingCodes?: string[]; }
function resolveNaturalTargetGreyPlan(level: number, greyPercentage: number): NaturalTargetGreyPlan {
  if (greyPercentage <= 40) return { targetShare: fraction(1, 1), naturalShare: fraction(0, 1) };
  if (greyPercentage <= 70) {
    const naturalCode = String(level);
    return naturalCodes.has(naturalCode) && catalogHas(naturalCode) ? { targetShare: fraction(3, 4), naturalShare: fraction(1, 4), naturalCode } : { targetShare: fraction(3, 4), naturalShare: fraction(1, 4), missingCodes: [naturalCode] };
  }
  const doubleNaturalCode = `${level}/00`;
  if (intenseNaturalCodes.has(doubleNaturalCode) && catalogHas(doubleNaturalCode)) return { targetShare: fraction(1, 2), naturalShare: fraction(1, 2), naturalCode: doubleNaturalCode };
  const sameLevelNatural = String(level);
  if (naturalCodes.has(sameLevelNatural) && catalogHas(sameLevelNatural)) return {
    targetShare: fraction(1, 2), naturalShare: fraction(1, 2), naturalCode: sameLevelNatural,
    fallbackWarning: `كود ${doubleNaturalCode} غير متوفر للمستوى ${level}؛ استخدمنا Natural /0 من نفس المستوى كأساس مع دمج الوزن والتحذير.`,
  };
  return { targetShare: fraction(1, 2), naturalShare: fraction(1, 2), missingCodes: [doubleNaturalCode, sameLevelNatural] };
}
function applyNaturalTargetGreyRule(formula: ChemicalBrainComponent[], greyPercentage: number): { formula: ChemicalBrainComponent[]; missingCodes?: string[]; fallbackWarnings: string[] } {
  if (greyPercentage <= 0) return { formula, fallbackWarnings: [] };
  const targetComponents: ChemicalBrainComponent[] = [], naturalComponents: ChemicalBrainComponent[] = [], fallbackWarnings: string[] = [];
  for (const component of formula) {
    if (!/^\d{1,2}$/.test(component.code) || !naturalCodes.has(component.code)) { targetComponents.push(component); continue; }
    const plan = resolveNaturalTargetGreyPlan(Number(component.code), greyPercentage);
    if (plan.missingCodes) return { formula: [], missingCodes: plan.missingCodes, fallbackWarnings };
    if (plan.fallbackWarning) fallbackWarnings.push(plan.fallbackWarning);
    targetComponents.push({ ...component, fraction: multiplyFractions(component.fraction, plan.targetShare) });
    if (plan.naturalShare.numerator > 0 && plan.naturalCode) naturalComponents.push({
      code: plan.naturalCode, fraction: multiplyFractions(component.fraction, plan.naturalShare),
      explanation: plan.fallbackWarning ? "Natural /0 same-level fallback; warning retained." : "Same-level Natural base under the target-grey band.",
    });
  }
  return { formula: mergeChemicalComponents([...targetComponents, ...naturalComponents]), fallbackWarnings };
}

function isReflectiveCode(code: string): boolean {
  const match = /^(\d{1,2})\/(\d{1,3})$/.exec(code);
  return match !== null && match[2] !== "00";
}

function isPorositySensitiveReflection(formula: ChemicalBrainComponent[]): boolean {
  return formula.some((component) => /^(\d{1,2})\/(55|555|44)$/.test(component.code));
}

/**
 * ADOPTED_INTERNAL_RULE.
 * Reflective-target allocation is independent of service goal and stubborn-grey flag.
 * This internal preview rule is not an officially verified Elgon manufacturer rule.
 */
interface ReflectiveGreyCoveragePlan {
  targetShare: Fraction;
  naturalShare: Fraction;
  naturalCode?: string;
  fallbackWarning?: string;
  missingCodes?: string[];
}

function resolveReflectiveGreyCoveragePlan(level: number, greyPercentage: number): ReflectiveGreyCoveragePlan {
  if (greyPercentage <= 40) return { targetShare: fraction(1, 1), naturalShare: fraction(0, 1) };
  if (greyPercentage <= 70) {
    const naturalCode = String(level);
    return naturalCodes.has(naturalCode) && catalogHas(naturalCode)
      ? { targetShare: fraction(3, 4), naturalShare: fraction(1, 4), naturalCode }
      : { targetShare: fraction(3, 4), naturalShare: fraction(1, 4), missingCodes: [naturalCode] };
  }
  const doubleNaturalCode = `${level}/00`;
  if (intenseNaturalCodes.has(doubleNaturalCode) && catalogHas(doubleNaturalCode)) {
    return { targetShare: fraction(1, 2), naturalShare: fraction(1, 2), naturalCode: doubleNaturalCode };
  }
  const ordinaryNaturalCode = String(level);
  if (naturalCodes.has(ordinaryNaturalCode) && catalogHas(ordinaryNaturalCode)) {
    return {
      targetShare: fraction(1, 2), naturalShare: fraction(1, 2), naturalCode: ordinaryNaturalCode,
      fallbackWarning: `كود /00 غير متوفر للمستوى ${level}؛ استخدمنا Natural العادي من نفس المستوى (${ordinaryNaturalCode}) بنسبة 50% كحل مؤقت.`,
    };
  }
  return { targetShare: fraction(1, 2), naturalShare: fraction(1, 2), missingCodes: [doubleNaturalCode, ordinaryNaturalCode] };
}

function greyCoverageTraceDetail(
  input: ChemicalBrainInput,
  porosityDominatesGrey: boolean,
  plan: ReflectiveGreyCoveragePlan,
): string {
  const strategy = input.greyCoverageStrategy;
  if (strategy === undefined) return "No grey service goal was selected.";
  const naturalShare = plan.naturalShare.numerator / plan.naturalShare.denominator * 100;
  if (porosityDominatesGrey) {
    return `Service goal ${strategy}; grey ${input.greyPercentage}%; stubborn grey ${input.stubbornGrey === true ? "yes" : "no"}; the existing porosity adjustment superseded the grey allocation.`;
  }
  return `Service goal ${strategy}; grey ${input.greyPercentage}%; stubborn grey ${input.stubbornGrey === true ? "yes" : "no"}; service goal does not change the band allocation; target share ${100 - naturalShare}%; natural share ${naturalShare}%.`;
}

function applyGreyCoverageWorkingRule(
  formula: ChemicalBrainComponent[],
  greyPercentage: number,
): { formula: ChemicalBrainComponent[]; missingCodes?: string[]; fallbackWarnings: string[] } {
  if (greyPercentage <= 0) return { formula, fallbackWarnings: [] };
  const adjusted: ChemicalBrainComponent[] = [];
  const fallbackWarnings: string[] = [];
  for (const component of formula) {
    const match = /^(\d{1,2})(?:\/(\d{1,3}))?$/.exec(component.code);
    if (!match || match[2] === "00") { adjusted.push(component); continue; }
    const plan = resolveReflectiveGreyCoveragePlan(Number(match[1]), greyPercentage);
    if (plan.missingCodes) return { formula: [], missingCodes: plan.missingCodes, fallbackWarnings };
    if (plan.fallbackWarning) fallbackWarnings.push(plan.fallbackWarning);
    if (plan.naturalShare.numerator === 0 || !plan.naturalCode) {
      adjusted.push({ ...component, fraction: multiplyFractions(component.fraction, plan.targetShare) });
      continue;
    }
    adjusted.push({ ...component, fraction: multiplyFractions(component.fraction, plan.targetShare), explanation: "حصة من اللون الهدف حسب شريط نسبة الشيب المعتمد." });
    adjusted.push({
      code: plan.naturalCode,
      fraction: multiplyFractions(component.fraction, plan.naturalShare),
      explanation: plan.fallbackWarning ? "حصة Natural عادي من نفس المستوى كحل مؤقت معلن لعدم توفر /00." : "حصة Natural من نفس المستوى حسب شريط نسبة الشيب المعتمد.",
    });
  }
  return { formula: adjusted, fallbackWarnings };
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
    const naturalInventory = naturalCodes;
    if (!catalogHas(naturalCode) || !naturalInventory.has(naturalCode)) {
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
 * It performs exact catalog lookup, rational interpolation, and the adopted
 * grey-coverage allocation marked ADOPTED_INTERNAL_RULE.
 * That working allocation is not an officially verified Elgon manufacturer rule.
 * Instagram evidence is not imported or read by this calculation module.
 */
export function deriveChemicalBrain(input: ChemicalBrainInput): ChemicalBrainResult {
  const trace: Array<{ rule: string; detail: string; sourceBasis?: "CROSS_BRAND_CONSENSUS" }> = [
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

  if (input.greyPercentage > 0 && input.greyCoverageStrategy === undefined) {
    trace.push({ rule: "GREY_STRATEGY_REQUIRED", detail: "Grey is present but no explicit FULL_COVERAGE or GREY_BLENDING strategy was selected; formula derivation is blocked." });
    return blocked("BLOCKED - NO VALID DERIVATION: Choose an explicit grey coverage strategy before deriving a dye formula.", trace);
  }
  if (input.greyPercentage > 0 && input.greyCoverageStrategy !== undefined) {
    trace.push({
      rule: "GREY_STRATEGY_SELECTED",
      detail: `Strategy ${input.greyCoverageStrategy} selected for ${input.greyPercentage}% grey; stubborn grey ${input.stubbornGrey === true ? "enabled" : "disabled"}.`,
    });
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
  const parsedFractionalReflectionTarget = parseFractionalReflectionTarget(targetRaw);
  const naturalTargetReflection = parsedFractionalReflectionTarget?.reflection === "0";
  const fractionalReflectionTarget = naturalTargetReflection ? null : parsedFractionalReflectionTarget;
  const targetLevel = exactTarget && typeof exactTarget.depth === "number"
    ? exactTarget.depth
    : parsedFractionalReflectionTarget
      ? parsedFractionalReflectionTarget.whole + parsedFractionalReflectionTarget.numerator / parsedFractionalReflectionTarget.denominator
      : parseLevel(targetRaw);

  if (targetLevel === null || targetLevel === undefined) {
    if (targetRaw.includes("/") && !exactTarget) {
      trace.push({ rule: "TARGET_CATALOG_CHECK", detail: `Target shade code ${targetRaw} is not listed in the catalog.` });
      return blocked("NOT IN CATALOG", trace);
    }
    return blocked("BLOCKED - NO VALID DERIVATION: The target level format is invalid or its depth cannot be parsed.", trace);
  }

  // Validate the same reflective-target plan that the application path will emit.
  if (exactTarget) {
    if (isReflectiveCode(targetRaw) && input.greyPercentage > 40) {
      const plan = resolveReflectiveGreyCoveragePlan(targetLevel, input.greyPercentage);
      if (plan.missingCodes) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required same-level grey-coverage Natural code(s) ${plan.missingCodes.join(" and ")} are missing from the required Moda&Styling family.` });
        return blocked("NOT IN CATALOG", trace);
      }
    } else if (input.greyPercentage > 0 && naturalCodes.has(targetRaw)) {
      const plan = resolveNaturalTargetGreyPlan(targetLevel, input.greyPercentage);
      if (plan.missingCodes) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required Natural-target code(s) ${plan.missingCodes.join(" and ")} are missing from the required Moda&Styling family.` });
        return blocked("NOT IN CATALOG", trace);
      }
    }
  } else {
    const preflightTarget = parseDecimal(targetRaw) ?? parsedFractionalReflectionTarget;
    if (!preflightTarget) {
      if (targetRaw.includes("/") && !catalogHas(targetRaw)) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Target output code ${targetRaw} is missing from the catalog.` });
        return blocked("NOT IN CATALOG", trace);
      }
      return blocked("BLOCKED - NO VALID DERIVATION: The target is neither a catalog shade nor a valid numeric level.", trace);
    }

    if (preflightTarget.numerator === 0) {
      const outputCode = fractionalReflectionTarget
        ? `${preflightTarget.whole}/${fractionalReflectionTarget.reflection}`
        : String(preflightTarget.whole);
      if (!catalogHas(outputCode)) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required output code ${outputCode} is missing from the catalog.` });
        return blocked("NOT IN CATALOG", trace);
      }
      if (fractionalReflectionTarget && fractionalReflectionTarget.reflection !== "00" && input.greyPercentage > 40) {
        const plan = resolveReflectiveGreyCoveragePlan(preflightTarget.whole, input.greyPercentage);
        if (plan.missingCodes) {
          trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required same-level grey-coverage Natural code(s) ${plan.missingCodes.join(" and ")} are missing from the required Moda&Styling family.` });
          return blocked("NOT IN CATALOG", trace);
        }
      } else if (!fractionalReflectionTarget && input.greyPercentage > 0) {
        const plan = resolveNaturalTargetGreyPlan(preflightTarget.whole, input.greyPercentage);
        if (plan.missingCodes) {
          trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required Natural-target code(s) ${plan.missingCodes.join(" and ")} are missing from the required Moda&Styling family.` });
          return blocked("NOT IN CATALOG", trace);
        }
      }
    } else {
      const suffix = fractionalReflectionTarget
        ? `/${fractionalReflectionTarget.reflection}`
        : "";
      const lowerCode = `${preflightTarget.whole}${suffix}`;
      const upperCode = `${preflightTarget.whole + 1}${suffix}`;
      const missingCodes = [lowerCode, upperCode].filter((code) => !catalogHas(code));
      const invalidNaturalFamily = input.greyPercentage === 0 && !fractionalReflectionTarget &&
        (!naturalCodes.has(lowerCode) || !naturalCodes.has(upperCode));
      const requiredGreyPlans = input.greyPercentage > 0
        ? fractionalReflectionTarget && fractionalReflectionTarget.reflection !== "00"
          ? [preflightTarget.whole, preflightTarget.whole + 1].map((level) => resolveReflectiveGreyCoveragePlan(level, input.greyPercentage))
          : !fractionalReflectionTarget
            ? [preflightTarget.whole, preflightTarget.whole + 1].map((level) => resolveNaturalTargetGreyPlan(level, input.greyPercentage))
            : []
        : [];
      const missingGreyCodes = requiredGreyPlans.flatMap((plan) => plan.missingCodes ?? []);
      if (missingCodes.length > 0 || invalidNaturalFamily || missingGreyCodes.length > 0) {
        trace.push({
          rule: "OUTPUT_CATALOG_CHECK",
          detail: `Required output codes are unavailable: ${[...missingCodes, ...missingGreyCodes].join(", ") || "the codes are not in the required natural family"}.`,
        });
        return blocked("NOT IN CATALOG", trace);
      }
    }
  }

  const darkeningDifference = currentLevel - targetLevel;
  trace.push({ rule: "LEVEL_DISTANCE", detail: `Current level ${currentLevel}; target level ${targetLevel}; level difference ${darkeningDifference}.` });
  // Moda&Styling Color Manual: this is a two-tone darkening limit, not a lightening limit.
  if (darkeningDifference > 2) {
    return {
      status: "NEEDS REPIGMENTATION ASSESSMENT",
      formula: null,
      explanation: ["The target is more than two levels darker than the current hair level. Moda&Styling darkening is limited to two tones, so a separate repigmentation assessment is required."],
      trace: [...trace, { rule: "REPIGMENTATION_ASSESSMENT_REQUIRED", detail: "The darkening difference exceeds two tones; a separate repigmentation assessment is required." }],
      approvedForFormulaExecution: false,
      trainingExamplesUsedForCalculation: false,
    };
  }

  if (exactTarget) {
    let exactFormula: ChemicalBrainComponent[] = [{
      code: targetRaw,
      fraction: { numerator: 1, denominator: 1 },
      explanation: "The requested shade code is listed exactly in the Moda&Styling catalog.",
    }];
    if (naturalCodes.has(targetRaw) && input.greyPercentage > 0) {
      const naturalAdjusted = applyNaturalTargetGreyRule(exactFormula, input.greyPercentage);
      if (naturalAdjusted.missingCodes) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required Natural-target code(s) ${naturalAdjusted.missingCodes.join(" and ")} are missing from the required Moda&Styling family.` });
        return blocked("NOT IN CATALOG", trace);
      }
      for (const warning of naturalAdjusted.fallbackWarnings) trace.push({ rule: "GREY_NATURAL_FALLBACK", detail: warning });
      exactFormula = naturalAdjusted.formula;
      trace.push({ rule: "NATURAL_TARGET_GREY_POLICY", detail: "The selected Natural /0 target is preserved; same-code shares are merged and /00 is added only as the separate 71-100 basis." });
    }
    if (isReflectiveCode(targetRaw) && input.greyPercentage > 0) {
      if (input.greyPercentage > 40 && input.porosity !== "NORMAL" && isPorositySensitiveReflection(exactFormula)) {
        return blocked(
          "BLOCKED - NO VALID DERIVATION: Grey coverage and the existing porosity adjustment would both add natural components; their stacking is not defined.",
          [...trace, { rule: "POROSITY_GREY_INTERACTION", detail: "The existing porosity adjustment is not combined with the adopted grey-coverage allocation when both would add natural components." }],
        );
      }
      const porosityDominatesGrey = input.greyPercentage <= 40 && input.porosity !== "NORMAL" && isPorositySensitiveReflection(exactFormula);
      const greyAdjusted = porosityDominatesGrey
        ? { formula: exactFormula, missingCodes: undefined, fallbackWarnings: [] as string[] }
        : applyGreyCoverageWorkingRule(exactFormula, input.greyPercentage);
      if (porosityDominatesGrey) trace.push({ rule: "GREY_POROSITY_MAX_SHARE", detail: "For grey at or below 40%, the existing porosity share is at least as large as the selected grey allocation; the larger share is used once, not stacked." });
      if (greyAdjusted.missingCodes) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required same-level grey-coverage Natural code(s) ${greyAdjusted.missingCodes.join(" and ")} are missing from the catalog.` });
        return blocked("NOT IN CATALOG", trace);
      }
      for (const warning of greyAdjusted.fallbackWarnings) trace.push({ rule: "GREY_NATURAL_FALLBACK", detail: warning });
      exactFormula = greyAdjusted.formula;
      trace.push({
        rule: "GREY_COVERAGE_ADOPTED_INTERNAL_RULE",
        sourceBasis: "CROSS_BRAND_CONSENSUS",
        detail: greyCoverageTraceDetail(input, porosityDominatesGrey, resolveReflectiveGreyCoveragePlan(targetLevel, input.greyPercentage)),
      });
    }
    const adjusted = adjustIntensiveReflectionForPorosity(exactFormula, input.porosity);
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
      explanation: [
        adjusted.adjusted
          ? input.porosity === "HIGH"
            ? "High porosity can increase pigment uptake and deposit intensity; the intense reflection was balanced with the same-level natural shade."
            : "Low porosity can resist color penetration; the intense reflection remains the larger share to support a visible reflection."
          : "The requested shade matches a code listed in the Moda&Styling catalog.",
        ...(isReflectiveCode(targetRaw) && input.greyPercentage > 0
          ? ["The employee-selected service goal is recorded; reflective grey allocation follows the approved percentage band."]
          : []),
        ...trace.filter((item) => item.rule === "GREY_NATURAL_FALLBACK").map((item) => item.detail),
      ],
      trace: [...trace, { rule: "DIRECT_CATALOG_MATCH", detail: `Found ${targetRaw} as an exact code in the catalog.` }],
      approvedForFormulaExecution: false,
      trainingExamplesUsedForCalculation: false,
    };
  }

  const parsedTarget = parseDecimal(targetRaw) ?? parsedFractionalReflectionTarget;
  if (!parsedTarget) {
    return blocked("BLOCKED - NO VALID DERIVATION: The target is neither a catalog shade nor a valid numeric level.", trace);
  }

  const fractionalPart = parsedTarget.numerator / parsedTarget.denominator;
  if (fractionalPart === 0) {
    const naturalCode = String(parsedTarget.whole);
    const chosenCode = fractionalReflectionTarget
      ? `${naturalCode}/${fractionalReflectionTarget.reflection}`
      : naturalCode;
    if (!catalogHas(chosenCode)) {
      trace.push({ rule: "TARGET_CATALOG_CHECK", detail: `Selected shade code ${chosenCode} is missing from the catalog.` });
      return blocked("NOT IN CATALOG", trace);
    }
    let wholeFormula: ChemicalBrainComponent[] = [{
      code: chosenCode, fraction: { numerator: 1, denominator: 1 },
      explanation: "The catalogued same-level Natural /0 target matches the requested whole-number level.",
    }];
    if (!fractionalReflectionTarget && input.greyPercentage > 0 && naturalCodes.has(chosenCode)) {
      const naturalAdjusted = applyNaturalTargetGreyRule(wholeFormula, input.greyPercentage);
      if (naturalAdjusted.missingCodes) {
        trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required Natural-target code(s) ${naturalAdjusted.missingCodes.join(" and ")} are missing from the required Moda&Styling family.` });
        return blocked("NOT IN CATALOG", trace);
      }
      for (const warning of naturalAdjusted.fallbackWarnings) trace.push({ rule: "GREY_NATURAL_FALLBACK", detail: warning });
      wholeFormula = naturalAdjusted.formula;
      trace.push({ rule: "NATURAL_TARGET_GREY_POLICY", detail: "The selected whole-level Natural /0 target is preserved and its band-specific basis is applied at the same level." });
    }
    return {
      status: "DIRECT_MATCH",
      formula: wholeFormula,
      explanation: [
        "A whole-number target level requires no interpolation between adjacent levels.",
        ...trace.filter(item => item.rule === "GREY_NATURAL_FALLBACK").map(item => item.detail),
      ],
      trace: [...trace, { rule: !fractionalReflectionTarget && input.greyPercentage > 0 ? "NATURAL_TARGET_GREY_POLICY" : "DIRECT_NATURAL_LEVEL", detail: `Selected catalog shade ${chosenCode}.` }],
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
    : "";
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
      explanation: fractionalReflectionTarget
        ? `The upper adjacent level is ${upperLevel} in the selected reflection family; its fraction ${upperFraction.numerator}/${upperFraction.denominator} completes the target depth.`
        : input.greyPercentage > 0
          ? `The upper adjacent level is ${upperLevel} in the selected Natural /0 target family before the band-specific basis is applied; its fraction ${upperFraction.numerator}/${upperFraction.denominator} completes the target depth.`
          : `The upper adjacent level is ${upperLevel}; its fraction ${upperFraction.numerator}/${upperFraction.denominator} completes the requested target depth.`,
    },
  ];

  let formulaForPorosity = formula;
  if (!fractionalReflectionTarget && input.greyPercentage > 0) {
    const naturalAdjusted = applyNaturalTargetGreyRule(formula, input.greyPercentage);
    if (naturalAdjusted.missingCodes) {
      trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required Natural-target code(s) ${naturalAdjusted.missingCodes.join(" and ")} are missing from the required Moda&Styling family.` });
      return blocked("NOT IN CATALOG", trace);
    }
    for (const warning of naturalAdjusted.fallbackWarnings) trace.push({ rule: "GREY_NATURAL_FALLBACK", detail: warning });
    formulaForPorosity = naturalAdjusted.formula;
    trace.push({ rule: "NATURAL_TARGET_GREY_POLICY", detail: "Fractional Natural /0 targets are interpolated at adjacent levels; the grey plan is applied per level and duplicate codes are merged." });
  }
  if (fractionalReflectionTarget && fractionalReflectionTarget.reflection !== "00" && input.greyPercentage > 0) {
    if (input.greyPercentage > 40 && input.porosity !== "NORMAL" && isPorositySensitiveReflection(formula)) {
      return blocked(
        "BLOCKED - NO VALID DERIVATION: Grey coverage and the existing porosity adjustment would both add natural components; their stacking is not defined.",
        [...trace, { rule: "POROSITY_GREY_INTERACTION", detail: "The existing porosity adjustment is not combined with the adopted grey-coverage allocation when both would add natural components." }],
      );
    }
    const porosityDominatesGrey = input.greyPercentage <= 40 && input.porosity !== "NORMAL" && isPorositySensitiveReflection(formula);
    const greyAdjusted = porosityDominatesGrey
      ? { formula, missingCodes: undefined, fallbackWarnings: [] as string[] }
      : applyGreyCoverageWorkingRule(formula, input.greyPercentage);
    if (porosityDominatesGrey) trace.push({ rule: "GREY_POROSITY_MAX_SHARE", detail: "For grey at or below 40%, the existing porosity share is at least as large as the selected grey allocation; the larger share is used once, not stacked." });
    if (greyAdjusted.missingCodes) {
      trace.push({ rule: "OUTPUT_CATALOG_CHECK", detail: `Required same-level grey-coverage Natural code(s) ${greyAdjusted.missingCodes.join(" and ")} are missing from the catalog.` });
      return blocked("NOT IN CATALOG", trace);
    }
    for (const warning of greyAdjusted.fallbackWarnings) trace.push({ rule: "GREY_NATURAL_FALLBACK", detail: warning });
    formulaForPorosity = greyAdjusted.formula;
    trace.push({
      rule: "GREY_COVERAGE_ADOPTED_INTERNAL_RULE",
      sourceBasis: "CROSS_BRAND_CONSENSUS",
      detail: greyCoverageTraceDetail(input, porosityDominatesGrey, resolveReflectiveGreyCoveragePlan(lowerLevel, input.greyPercentage)),
    });
  }

  const porosityAdjusted = adjustIntensiveReflectionForPorosity(formulaForPorosity, input.porosity);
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
  if (input.greyPercentage > 0 && !fractionalReflectionTarget) {
    trace.push({ rule: "NATURAL_TARGET_GREY_POLICY", detail: "Natural /0 target identity is preserved; only the same-level basis specified by the band plan is added." });
  }
  return {
    status: "DERIVED_FRACTIONAL_LEVEL",
    formula: porosityAdjusted.formula,
    explanation: [
      "The result uses mathematical interpolation between adjacent catalog levels; target identity is preserved and any grey-band basis is resolved independently at each level.",
      ...(porosityAdjusted.adjusted
        ? [input.porosity === "HIGH"
            ? "High porosity can increase pigment uptake and deposit; intense reflections are balanced with natural shades to reduce excessive saturation or darkening."
            : "Low porosity can resist color penetration; the intense reflection remains dominant to support visible reflect."]
        : ["No porosity adjustment is applied to non-intense reflections or to normal porosity."]),
      ...(input.greyPercentage > 0
        ? [fractionalReflectionTarget && fractionalReflectionTarget.reflection !== "00"
            ? "The employee-selected service goal is recorded; reflective grey allocation follows the approved percentage band."
            : !fractionalReflectionTarget
              ? "The selected Natural /0 target is preserved; the approved grey band adds only its same-level basis."
              : "An explicit /00 target remains the selected target at 100%, without a separate Natural basis."]
        : []),
      ...trace.filter((item) => item.rule === "GREY_NATURAL_FALLBACK").map((item) => item.detail),
    ],
    trace,
    approvedForFormulaExecution: false,
    trainingExamplesUsedForCalculation: false,
  };
}
