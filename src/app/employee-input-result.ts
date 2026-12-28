import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import {
  APPROVED_FOR_FORMULA_EXECUTION,
  type ChemicalBrainComponent,
  type ChemicalBrainResult,
} from "../domain/formula/chemical-brain.js";
import { catalogHasShade } from "./employee-input-catalog.js";

export type EmployeeInputStatus =
  | "DERIVED_FRACTIONAL_LEVEL"
  | "DIRECT_MATCH"
  | "READY_WITH_REPIGMENTATION_PLAN"
  | "NEEDS REPIGMENTATION ASSESSMENT"
  | "NEEDS LIGHTENING ASSESSMENT"
  | "NEEDS_HIGH_LIFT_ASSESSMENT"
  | "NEEDS_TONER_ASSESSMENT"
  | "NEEDS_CHROMA_ASSESSMENT"
  | "NEEDS_CORRECTOR_ASSESSMENT"
  | "يلزم تقييم قبل استعمال 0/0"
  | "NEEDS_CONDITION_ASSESSMENT"
  | "NEEDS_POST_REMOVAL_ASSESSMENT"
  | "NOT IN CATALOG"
  | "BLOCKED - NO VALID DERIVATION";

export interface EmployeeRepigmentationStep {
  formula: Array<ChemicalBrainComponent & { grams: number | null }>;
  mixingRatio: "1:1";
  oxidantGrams: number;
  oxidantVolume: 10;
  processingTimeMin: 20;
  processingTimeMax: 20;
  processingCheckpointMinutes: 20;
}

export interface EmployeeInputTrace {
  schemaVersion: 1;
  zone: "الجذور" | "الأطوال" | "مفردة";
  serviceType: string;
  inputs: {
    hairHistory: string;
    currentShadeCode: string;
    naturalLevel: number | null;
    greyPercentage: number | null;
    greyCoverageStrategy: string | null;
    targetLevel: string;
    targetReflection: string;
    hairCondition: string;
    porosity: string;
    colourWeight: number | null;
    stubbornGrey: boolean;
    correctorReinforcement: string;
    zeroZeroUse: string;
    longHairDilution: boolean;
    zeroZeroRemovalStrength: string | null;
    strandTestAccepted: boolean;
    colourRemovalAssessmentPending: boolean;
  };
  decisions: Array<{ key: string; value: string | number | boolean | null }>;
  outcome: { status: EmployeeInputStatus; reasonCode: string | null };
  mix: {
    components: Array<{ code: string; grams: number }>;
    totalColourGrams: number | null;
    vesselKey: string;
    oxygenGroupKey: string | null;
    repigmentation: { components: Array<{ code: string; grams: number }>; totalColourGrams: number; oxidantVolume: number; oxidantGrams: number; mixingRatio: string; processingTimeMin: number; processingTimeMax: number; checkpointMinutes: number } | null;
    oxidantVolume: number | null;
    oxidantGrams: number | null;
    developerGramsConfirmed?: null;
    mixingRatio: string | null;
    processingTimeMin: number | null;
    processingTimeMax: number | null;
    checkpointMinutes: number | null;
  } | null;
  chemicalRules: Array<{ rule: string; detail: string }>;
  ignoredInputs: string[];
  timer: { durationMinutes: number; checkpointMinutes: number; startEvent: "DYE_APPLIED" } | null;
}

export interface EmployeeInputZoneTrace {
  zone: "الجذور" | "الأطوال";
  trace: EmployeeInputTrace;
}

export function employeeInputStatusLabel(status: EmployeeInputStatus): string {
  const labels: Record<EmployeeInputStatus, string> = {
    DERIVED_FRACTIONAL_LEVEL: "درجة مشتقة بين مستويين",
    DIRECT_MATCH: "مطابقة مباشرة",
    READY_WITH_REPIGMENTATION_PLAN: "خطة إعادة تصبغ مطلوبة",
    "NEEDS REPIGMENTATION ASSESSMENT": "يلزم تقييم إعادة التصبغ",
    "NEEDS LIGHTENING ASSESSMENT": "يلزم تقييم التفتيح",
    NEEDS_HIGH_LIFT_ASSESSMENT: "يلزم تقييم الهاي لفت",
    NEEDS_TONER_ASSESSMENT: "يلزم تقييم التونر",
    NEEDS_CHROMA_ASSESSMENT: "يلزم تقييم الكروما",
    NEEDS_CORRECTOR_ASSESSMENT: "يلزم تقييم المصحح",
    "يلزم تقييم قبل استعمال 0/0": "يلزم تقييم قبل استعمال 0/0",
    NEEDS_CONDITION_ASSESSMENT: "يلزم تقييم سلامة الشعر",
    NEEDS_POST_REMOVAL_ASSESSMENT: "يلزم إعادة تشخيص الشعر بعد إزالة اللون",
    "NOT IN CATALOG": "الدرجة غير موجودة في الكتالوج",
    "BLOCKED - NO VALID DERIVATION": "الخلطة محجوبة — أكملي التشخيص",
  };
  return labels[status];
}

export function employeeInputExplanationLabel(line: string): string {
  return line
    .replace(/OFFICIAL_ELGON_CATALOG|ADOPTED_INTERNAL_RULE|CROSS_BRAND_CONSENSUS|INTERNAL_ENGINEERING_DECISION|APPROVED_FOR_FORMULA_EXECUTION/g, "")
    .replace(/\s*[·,:;]\s*$/g, "")
    .trim();
}


export function employeeInputAuditLabel(line: string): string {
  return line
    .replace(/ADOPTED_INTERNAL_RULE|CROSS_BRAND_CONSENSUS|OFFICIAL_ELGON_CATALOG|INTERNAL_ENGINEERING_DECISION|ELGON_CONFIRMATION_PENDING/g, "")
    .replace(/:\s*؛\s*/g, ": ")
    .replace(/(?:؛\s*)?المصدر\s*\.?/g, "")
    .replace(/\s+من\s*:/g, ":")
    .replace(/بروتوكول الخلط والأكسجين والوقت:\s*\.?/g, "")
    .replace(/مصحح تلقائي ضمن قاعدة المصحح الداخلية المعتمدة\./g, "مصحح تلقائي.")
    .replace(/NEEDS_HIGH_LIFT_ASSESSMENT|NEEDS HIGH LIFT ASSESSMENT/g, "يلزم تقييم الهاي لفت")
    .replace(/NEEDS_REPIGMENTATION_ASSESSMENT|NEEDS REPIGMENTATION ASSESSMENT/g, "يلزم تقييم إعادة التصبغ")
    .replace(/NEEDS_LIGHTENING_ASSESSMENT|NEEDS LIGHTENING ASSESSMENT/g, "يلزم تقييم التفتيح")
    .replace(/NEEDS_CONDITION_ASSESSMENT/g, "يلزم تقييم سلامة الشعر")
    .replace(/UNAVAILABLE_OXIDANT_VOLUME/g, "الأكسجين غير متاح للخدمة")
    .replace(/COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED|NEEDS_POST_REMOVAL_ASSESSMENT/g, "يلزم إعادة التشخيص بعد إزالة اللون")
    .replace(/DYE_APPLIED/g, "تم وضع الصبغة")
    .replace(/ANTICIPATED_UNDERTONE/g, "توقع الانعكاس")
    .replace(/DIAGNOSED_NEUTRALIZATION/g, "تشخيص التعادل")
    .replace(/INTENSIFY/g, "تقوية الانعكاس")
    .replace(/oxygenGroupKey|reasonCode|schemaVersion|chemicalRules|ignoredInputs|vesselKey|mixingRatio|startEvent|approvedForFormulaExecution/g, "")
    .replace(/VOL_10/g, "10 Vol")
    .replace(/VOL_20/g, "20 Vol")
    .replace(/\b(?:AWR|CHEMICAL_RULE|CHEM_RULE)[-_][A-Z0-9_-]+\b/g, "")
    .replace(/EmployeeInputTrace|EmployeeInputZoneTrace/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export interface EmployeeInputResult {
  status: EmployeeInputStatus;
  repigmentationStep?: EmployeeRepigmentationStep;
  totalProcessingMinutes?: number;
  formula: Array<ChemicalBrainComponent & { grams: number | null }> | null;
  mixingRatio: "1:1" | "1:2" | null;
  oxidantGrams: number | null;
  developerGramsConfirmed: null;
  oxidantVolume: 10 | 20 | 30 | 40 | null;
  processingTimeMin: number | null;
  processingTimeMax: number | null;
  processingCheckpointMinutes: number | null;
  stubbornGrey?: boolean;
  greyDistributionLevel?: 0 | 1 | 2;
  explanation: string[];
  approvedForFormulaExecution: false;
  blockingReason?: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" | "HAIR_CONDITION_REQUIRES_ASSESSMENT" | "UNAVAILABLE_OXIDANT_VOLUME" | "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED";
  conditionWarning?: string;
  salonNote?: string;
  trace?: EmployeeInputTrace;
  chemicalTrace?: Array<{ rule: string; detail: string }>;
  serviceDecisionStatus?: "not_applicable" | "assessment_required" | "blocked" | "consultation_required" | "solver_routed";
  serviceDecisionReasonCodes?: string[];
  serviceDecisionNextStep?: string | null;
}

function blocked(status: EmployeeInputStatus, explanation: string[]): EmployeeInputResult {
  return {
    status,
    formula: null,
    mixingRatio: null,
    oxidantGrams: null,
    oxidantVolume: null,
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    explanation,
    approvedForFormulaExecution: false,
    developerGramsConfirmed: null,
  };
}

function reflectionSuffix(code: string): string {
  const slash = code.indexOf("/");
  return slash === -1 ? "" : code.slice(slash);
}

const catalogEntriesByCode = new Map(
  modaStylingCatalog.entries.map((entry) => [entry.code, entry]),
);

function supportsOrdinaryModaOneToOne(component: ChemicalBrainComponent): boolean {
  const entry = catalogEntriesByCode.get(component.code);
  const levelMatch = /^(\d{1,2})(?:\/|$)/.exec(component.code);
  const level = levelMatch ? Number(levelMatch[1]) : null;

  // The 1:1 display ratio applies only to ordinary Moda shades in this employee result path.
  return component.code !== "0/0" &&
    level !== 12 &&
    entry?.entryType === "shade" &&
    entry.family !== "Chroma";
}

export function presentEmployeeInputResult(
  result: ChemicalBrainResult,
  requestedSuffix: string,
  totalWeight: number | null,
): EmployeeInputResult {
  if (result.trace.some((item) => item.rule === "GREY_STRATEGY_REQUIRED")) {
    return { ...blocked("BLOCKED - NO VALID DERIVATION", ["اختاري تغطية كاملة أو دمج الشيب قبل الخلطة."]), chemicalTrace: result.trace.map(({ rule, detail }) => ({ rule, detail })) };
  }
  if (!result.formula) return { ...blocked(result.status, result.explanation), chemicalTrace: result.trace.map(({ rule, detail }) => ({ rule, detail })) };

  if (result.formula.some((component) => {
    const suffix = reflectionSuffix(component.code);
    const neutralComponent = suffix === "" || suffix === "/00";
    return suffix !== requestedSuffix && !neutralComponent;
  })) {
    return { ...blocked("BLOCKED - NO VALID DERIVATION", [
      "المحرك الحالي لم يشتق الانعكاس الذي اخترتِه. لا يمكن عرض مكونات بدرجة انعكاس مختلفة على أنها خلطة صحيحة.",
      "يلزم تطوير واعتماد دعم مزج الانعكاسات قبل عرض هذه التركيبة.",
    ]), chemicalTrace: result.trace.map(({ rule, detail }) => ({ rule, detail })) };
  }

  if (!result.formula.every((component) => catalogHasShade(component.code))) {
    return { ...blocked("NOT IN CATALOG", ["يوجد مكوّن ناتج غير موجود في كتالوج Moda&Styling."]), chemicalTrace: result.trace.map(({ rule, detail }) => ({ rule, detail })) };
  }

  const fractionTotal = result.formula.reduce(
    (sum, component) => sum + component.fraction.numerator / component.fraction.denominator,
    0,
  );
  if (Math.abs(fractionTotal - 1) > 0.000001) {
    return { ...blocked("BLOCKED - NO VALID DERIVATION", [
      "مجموع كسور المكونات لا يساوي الوزن الكلي؛ لن يتم تحويلها إلى غرامات.",
    ]), chemicalTrace: result.trace.map(({ rule, detail }) => ({ rule, detail })) };
  }

  const hasOrdinaryModaOnly = result.formula.every(supportsOrdinaryModaOneToOne);
  const hasValidTotalWeight = totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0;

  return {
    status: result.status,
    formula: result.formula.map((component) => ({
      ...component,
      grams: hasValidTotalWeight
        ? totalWeight * component.fraction.numerator / component.fraction.denominator
        : null,
    })),
    mixingRatio: hasOrdinaryModaOnly && hasValidTotalWeight ? "1:1" : null,
    oxidantGrams: hasOrdinaryModaOnly && hasValidTotalWeight ? totalWeight : null,
    oxidantVolume: null,
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    explanation: result.explanation,
    approvedForFormulaExecution: APPROVED_FOR_FORMULA_EXECUTION,
    developerGramsConfirmed: null,
    chemicalTrace: result.trace.map(({ rule, detail }) => ({ rule, detail })),
  };
}


export interface EmployeeInputZoneBlock {
  zone: "الجذور" | "الأطوال";
  status: EmployeeInputStatus;
  explanation: string[];
  trace?: EmployeeInputTrace;
}

export type EmployeeInputExecutableResult = Omit<
  EmployeeInputResult,
  "formula" | "mixingRatio" | "oxidantGrams" | "oxidantVolume" | "processingTimeMin" | "processingTimeMax" | "processingCheckpointMinutes"
> & {
  formula: Array<ChemicalBrainComponent & { grams: number }>;
  mixingRatio: "1:1" | "1:2";
  oxidantGrams: number;
  oxidantVolume: 10 | 20 | 30 | 40;
  processingTimeMin: number;
  processingTimeMax: number;
  processingCheckpointMinutes: number;
};

export type EmployeeInputZonesResult =
  | {
      executionReady: true;
      roots: EmployeeInputExecutableResult;
      lengths: EmployeeInputExecutableResult;
      blockedZones: [];
      zoneTraces: EmployeeInputZoneTrace[];
      totalDyeGrams: number;
      totalOxidantGrams: number | null;
      productTotals: Array<{ code: string; grams: number }>;
      oxidantTotals: Array<{ volume: 10 | 20 | 30 | 40; grams: number }>;
      startOrder: "ROOTS_FIRST" | "LENGTHS_FIRST" | "TOGETHER";
      staggerMinutes: number;
      applicationInstruction: string;
    }
  | {
      executionReady: false;
      roots: null;
      lengths: null;
      blockedZones: EmployeeInputZoneBlock[];
      zoneTraces: EmployeeInputZoneTrace[];
      totalDyeGrams: null;
      totalOxidantGrams: null;
      productTotals: null;
      oxidantTotals: null;
      startOrder: null;
      staggerMinutes: null;
      applicationInstruction: null;
    };
