import type { ClientDiagnosis } from "./diagnosis/client-diagnosis-types.js";

export type LiftedLevel = 7 | 8 | 9 | 10;
export type UnderlyingYellow =
  | "DARK_YELLOW"
  | "YELLOW_ORANGE"
  | "LIGHT_YELLOW"
  | "PALE_YELLOW";
export type TonerTarget = "GREY" | "BEIGE" | "PLATINUM" | "PEARL";
export type TonerPorosity = "HIGH" | "OTHER" | "UNKNOWN";

export interface TonerInput {
  liftedLevel: LiftedLevel | null;
  underlyingYellow: UnderlyingYellow | null;
  target: TonerTarget | null;
  porosity: TonerPorosity;
}

export interface TonerPreview {
  status: "BLOCKED" | "ASSESSMENT_REQUIRED" | "DRAFT_ADOPTED_WORKING_RULE";
  directToningAllowed: boolean;
  modaShade: "UNKNOWN_PENDING_ELGON_MAPPING";
  modaGrams: null;
  oxidantGrams: null;
  ratio: "1:1";
  oxidantMaximumVol: 10;
  prohibitedOxidantVolumes: readonly [20, 30, 40];
  processingTimeMinutes: null;
  checkEveryMinutes: 3 | 5;
  fillerDecision: "UNKNOWN_PENDING_ELGON_PROTOCOL";
  secondLighteningSession: "UNKNOWN_PENDING_LIFTING_ASSESSMENT";
  warnings: string[];
  adoptedWorkingRule: "ADOPTED_WORKING_RULE - pending Elgon confirmation - salon standard";
  approved_for_formula_execution: false;
  canExport: false;
  canPrint: false;
}

export function tonerDefaultsFromDiagnosis(diagnosis: ClientDiagnosis): TonerInput {
  const root = diagnosis.zones.roots;
  const level = root.artificialLevel ?? root.naturalLevel;
  const liftedLevel: LiftedLevel | null = level === 7 || level === 8 || level === 9 || level === 10 ? level : null;
  const observation = root.pigmentObservation;
  const underlyingYellow: UnderlyingYellow | null = observation?.dominantFamily !== "yellow" ? null
    : observation.intensity === "subtle" ? "PALE_YELLOW"
      : observation.intensity === "moderate" ? "LIGHT_YELLOW"
        : observation.intensity === "strong" ? "DARK_YELLOW" : null;
  const targetText = `${diagnosis.targetSwatchId ?? ""} ${diagnosis.notes}`.toLowerCase();
  const target: TonerTarget | null = /grey|gray|رمادي/.test(targetText) ? "GREY"
    : /beige|بيج/.test(targetText) ? "BEIGE"
      : /platinum|بلاتيني/.test(targetText) ? "PLATINUM"
        : /pearl|لؤلؤي/.test(targetText) ? "PEARL" : null;
  const porosities = Object.values(diagnosis.zones).map(zone => zone.porosity);
  const porosity: TonerPorosity = porosities.includes("high") ? "HIGH"
    : porosities.every(value => value !== "unknown") ? "OTHER" : "UNKNOWN";
  return { liftedLevel, underlyingYellow, target, porosity };
}

export const ADOPTED_TONER_RULE =
  "ADOPTED_WORKING_RULE - pending Elgon confirmation - salon standard" as const;

/**
 * Produces a safety-first toner/rinse preview.
 * Shade mapping, weights, processing duration, filler criteria and re-lightening
 * thresholds remain unknown until supported by an Elgon protocol/catalog.
 */
export function previewToner(input: TonerInput): TonerPreview {
  const highPorosity = input.porosity === "HIGH";
  const warnings = [
    ADOPTED_TONER_RULE,
    "اختيار درجة Moda والوزن ومدة المعالجة غير متاح دون خريطة رينساج وبروتوكول Elgon موثق؛ لا تخمين."
  ];

  if (!input.liftedLevel || !input.underlyingYellow || !input.target) {
    return {
      status: "ASSESSMENT_REQUIRED",
      directToningAllowed: false,
      modaShade: "UNKNOWN_PENDING_ELGON_MAPPING",
      modaGrams: null,
      oxidantGrams: null,
      ratio: "1:1",
      oxidantMaximumVol: 10,
      prohibitedOxidantVolumes: [20, 30, 40],
      processingTimeMinutes: null,
      checkEveryMinutes: highPorosity ? 3 : 5,
      fillerDecision: "UNKNOWN_PENDING_ELGON_PROTOCOL",
      secondLighteningSession: "UNKNOWN_PENDING_LIFTING_ASSESSMENT",
      warnings: [...warnings, "أكملي المستوى والاصفرار والهدف قبل تقييم الرينساج."],
      adoptedWorkingRule: ADOPTED_TONER_RULE,
      approved_for_formula_execution: false,
      canExport: false,
      canPrint: false
    };
  }

  if (input.underlyingYellow === "YELLOW_ORANGE" && input.target === "GREY") {
    return {
      status: "BLOCKED",
      directToningAllowed: false,
      modaShade: "UNKNOWN_PENDING_ELGON_MAPPING",
      modaGrams: null,
      oxidantGrams: null,
      ratio: "1:1",
      oxidantMaximumVol: 10,
      prohibitedOxidantVolumes: [20, 30, 40],
      processingTimeMinutes: null,
      checkEveryMinutes: highPorosity ? 3 : 5,
      fillerDecision: "UNKNOWN_PENDING_ELGON_PROTOCOL",
      secondLighteningSession: "UNKNOWN_PENDING_LIFTING_ASSESSMENT",
      warnings: [
        ...warnings,
        "أصفر برتقالي مع هدف رمادي: ممنوع الرينساج الرمادي مباشرة؛ يلزم تنظيف/تصحيح الخلفية أولاً ثم إعادة التقييم."
      ],
      adoptedWorkingRule: ADOPTED_TONER_RULE,
      approved_for_formula_execution: false,
      canExport: false,
      canPrint: false
    };
  }

  if (highPorosity) {
    warnings.push("المسامية العالية: مدة أقصر من المعتاد، لكن المدة الرقمية غير محددة؛ تشييك كل 3 دقائق.");
  } else {
    warnings.push("تشييك الرينساج كل 5 دقائق؛ لا توجد مدة نهائية رقمية معتمدة في المدخلات.");
  }

  warnings.push("الرينساج: الأوكسجين بحد أقصى 10 Vol؛ يمنع 20 و30 و40 Vol.");
  warnings.push("قرار الفيلر قبل الرينساج وعدد جلسات السحب الإضافية يبقيان غير محسومين دون بروتوكول Elgon ومعاينة الخلفية.");

  return {
    status: "DRAFT_ADOPTED_WORKING_RULE",
    directToningAllowed: true,
    modaShade: "UNKNOWN_PENDING_ELGON_MAPPING",
    modaGrams: null,
    oxidantGrams: null,
    ratio: "1:1",
    oxidantMaximumVol: 10,
    prohibitedOxidantVolumes: [20, 30, 40],
    processingTimeMinutes: null,
    checkEveryMinutes: highPorosity ? 3 : 5,
    fillerDecision: "UNKNOWN_PENDING_ELGON_PROTOCOL",
    secondLighteningSession: "UNKNOWN_PENDING_LIFTING_ASSESSMENT",
    warnings,
    adoptedWorkingRule: ADOPTED_TONER_RULE,
    approved_for_formula_execution: false,
    canExport: false,
    canPrint: false
  };
}
