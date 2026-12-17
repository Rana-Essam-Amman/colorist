import type { ClientDiagnosis, Density, Length } from "./diagnosis/client-diagnosis-types.js";

export type LiftedLevel = 7 | 8 | 9 | 10;
export type UnderlyingYellow = "DARK_YELLOW" | "YELLOW_ORANGE" | "LIGHT_YELLOW" | "PALE_YELLOW";
export type TonerTarget = "GREY" | "BEIGE" | "PLATINUM" | "PEARL";
export type TonerPorosity = "HIGH" | "OTHER" | "UNKNOWN";

export interface TonerInput {
  liftedLevel: LiftedLevel | null;
  underlyingYellow: UnderlyingYellow | null;
  target: TonerTarget | null;
  porosity: TonerPorosity;
  hairLength?: Length | null;
  hairDensity?: Density | null;
}

export interface TonerPreview {
  status: "BLOCKED" | "ASSESSMENT_REQUIRED" | "DRAFT_ADOPTED_INTERNAL_RULE";
  directToningAllowed: boolean;
  modaShade: "UNKNOWN_PENDING_ELGON_MAPPING";
  modaGrams: 30 | 60;
  oxidantGrams: 30 | 60;
  ratio: "1:1";
  oxidantVol: 10;
  oxidantMaximumVol: 10;
  prohibitedOxidantVolumes: readonly [20, 30, 40];
  processingTimeMinutes: readonly [10, 20];
  checkEveryMinutes: 3 | 5;
  stopWhenTargetReached: true;
  fillerDecision: "UNKNOWN_PENDING_ELGON_PROTOCOL";
  secondLighteningSession: "UNKNOWN_PENDING_LIFTING_ASSESSMENT";
  warnings: string[];
  adoptedWorkingRule: "ADOPTED_INTERNAL_RULE";
  sourceBasis: "CROSS_BRAND_CONSENSUS";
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
  return {
    liftedLevel, underlyingYellow, target, porosity,
    hairLength: diagnosis.length,
    hairDensity: diagnosis.density
  };
}

export const ADOPTED_TONER_RULE: TonerPreview["adoptedWorkingRule"] =
  "ADOPTED_INTERNAL_RULE";

function standardBowlGrams(length: Length | null | undefined, density: Density | null | undefined): 30 | 60 {
  return length === "long" && density === "dense" ? 60 : 30;
}

/** Salon-standard rinse preview; shade mapping remains gated on Elgon's official chart. */
export function previewToner(input: TonerInput): TonerPreview {
  const highPorosity = input.porosity === "HIGH";
  const grams = standardBowlGrams(input.hairLength, input.hairDensity);
  const checkEveryMinutes: 3 | 5 = highPorosity ? 3 : 5;
  const common: Omit<TonerPreview, "status" | "directToningAllowed" | "warnings"> = {
    modaShade: "UNKNOWN_PENDING_ELGON_MAPPING" as const,
    modaGrams: grams,
    oxidantGrams: grams,
    ratio: "1:1" as const,
    oxidantVol: 10 as const,
    oxidantMaximumVol: 10 as const,
    prohibitedOxidantVolumes: [20, 30, 40] as const,
    processingTimeMinutes: [10, 20] as const,
    checkEveryMinutes,
    stopWhenTargetReached: true as const,
    fillerDecision: "UNKNOWN_PENDING_ELGON_PROTOCOL" as const,
    secondLighteningSession: "UNKNOWN_PENDING_LIFTING_ASSESSMENT" as const,
    adoptedWorkingRule: ADOPTED_TONER_RULE,
    sourceBasis: "CROSS_BRAND_CONSENSUS",
    approved_for_formula_execution: false as const,
    canExport: false as const,
    canPrint: false as const
  };

  if (!input.liftedLevel || !input.underlyingYellow || !input.target) {
    return {
      ...common,
      status: "ASSESSMENT_REQUIRED",
      directToningAllowed: false,
      warnings: [
        ADOPTED_TONER_RULE,
        "أكملي المستوى والخلفية والهدف قبل تحديد ملاءمة الرينساج؛ صحن الصالون القياسي والوقت وحدود الأوكسجين معروضة كمرجع فقط."
      ]
    };
  }

  if (input.underlyingYellow === "YELLOW_ORANGE" && input.target === "GREY") {
    return {
      ...common,
      status: "BLOCKED",
      directToningAllowed: false,
      warnings: [
        ADOPTED_TONER_RULE,
        "أصفر برتقالي مع هدف رمادي: ممنوع الرينساج الرمادي مباشرة؛ يلزم تنظيف/تصحيح الخلفية أولاً ثم إعادة التقييم."
      ]
    };
  }

  return {
    ...common,
    status: "DRAFT_ADOPTED_INTERNAL_RULE",
    directToningAllowed: true,
    warnings: [
      ADOPTED_TONER_RULE,
      `صحن الرينساج الستاندرد: ${grams}g Moda + ${grams}g أوكسجين 10 Vol بنسبة 1:1.`,
      "وقت الرينساج 10–20 دقيقة؛ تشييك كل 5 دقائق، وكل 3 دقائق للمسامية العالية.",
      "أوقفي الرينساج فور الوصول للدرجة المطلوبة؛ لا تنتظري نهاية المدى إذا وصل اللون قبلها.",
      "ممنوع استخدام 20 أو 30 أو 40 Vol للرينساج.",
      "درجة Moda النهائية تبقى مرتبطة بخريطة Elgon الرسمية؛ لا يتم تخمين كود الدرجة."
    ]
  };
}
