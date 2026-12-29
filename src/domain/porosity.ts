import type { ClientDiagnosis } from "./diagnosis/client-diagnosis-types.js";

export type PorosityLevel = "LOW" | "NORMAL" | "HIGH" | "ELASTIC";
export type PorosityHairCondition = "HEALTHY" | "DRY" | "POROUS" | "DAMAGED" | "PREVIOUSLY_BURNT";
export type ElasticityTest = "STRETCHES_AND_RETURNS" | "STRETCHES_AND_DOES_NOT_RETURN";
export type LighteningUse = "FULL_HEAD" | "POST_LIGHTENING_YELLOW_CLEANUP" | "FREEHAND_BALAYAGE";

export interface PorosityInput {
  porosity: PorosityLevel | null;
  hairCondition: PorosityHairCondition | null;
  elasticityTest: ElasticityTest | null;
  lighteningUse: LighteningUse;
}

export interface PorosityPreview {
  status: "DRAFT_ADOPTED_INTERNAL_RULE" | "ASSESSMENT_REQUIRED" | "STOP";
  developerAdjustment: { fromVol: 30; toVol: 20 } | null;
  developerMaximumVol: 20 | null;
  checkEveryMinutes: 5 | null;
  maximumProcessingMinutes: null;
  mixingPlan: "STANDARD_BOWL" | "TWO_SMALL_BOWLS_NO_UNSPECIFIED_GRAMS" | "NO_MIXTURE";
  filler: { required: boolean; shadeLevelsDarker: 2 | null; ratio: "1:1" | null; minutes: 10 | null };
  powder: { name: string; use: string; scalpAllowed: boolean | null } | null;
  warnings: string[];
  adoptedWorkingRule: "ADOPTED_INTERNAL_RULE";
  sourceBasis: "CROSS_BRAND_CONSENSUS";
  approved_for_formula_execution: false;
  canExport: false;
  canPrint: false;
}

export const ADOPTED_POROSITY_RULE: PorosityPreview["adoptedWorkingRule"] =
  "ADOPTED_INTERNAL_RULE";

export function porosityDefaultsFromDiagnosis(diagnosis: ClientDiagnosis): {
  porosity: PorosityLevel | null;
  hairCondition: PorosityHairCondition | null;
} {
  const zones = Object.values(diagnosis.zones);
  const porosities = zones.map(zone => zone.porosity);
  const conditions = zones.map(zone => zone.condition);
  const porosity: PorosityLevel | null = conditions.includes("elasticityConcern") ? "ELASTIC"
    : porosities.includes("high") ? "HIGH"
      : porosities.includes("medium") ? "NORMAL"
        : porosities.every(value => value === "low") ? "LOW" : null;
  const hairCondition: PorosityHairCondition | null = conditions.includes("damaged") ? "DAMAGED"
    : conditions.includes("dry") ? "DRY"
      : conditions.includes("porous") ? "POROUS"
        : conditions.every(value => value === "healthy") ? "HEALTHY" : null;
  return { porosity, hairCondition };
}

export function previewPorosity(input: PorosityInput): PorosityPreview {
  const warnings: string[] = [ADOPTED_POROSITY_RULE];
  const elasticStop = input.porosity === "ELASTIC" ||
    input.elasticityTest === "STRETCHES_AND_DOES_NOT_RETURN";
  if (elasticStop) {
    return {
      status: "STOP", developerAdjustment: null, developerMaximumVol: null,
      checkEveryMinutes: null, maximumProcessingMinutes: null, mixingPlan: "NO_MIXTURE",
      filler: { required: false, shadeLevelsDarker: null, ratio: null, minutes: null },
      powder: null,
      warnings: [...warnings, "الشعر المطاطي أو اختبار يتمدد ولا يرجع: توقيف كامل، اختبار خصلة إجباري، ولا تُعرض أي خلطة."],
      adoptedWorkingRule: ADOPTED_POROSITY_RULE,
      sourceBasis: "CROSS_BRAND_CONSENSUS",
      approved_for_formula_execution: false, canExport: false, canPrint: false
    };
  }

  if (input.porosity === null) {
    return {
      status: "ASSESSMENT_REQUIRED", developerAdjustment: null, developerMaximumVol: null,
      checkEveryMinutes: null, maximumProcessingMinutes: null, mixingPlan: "NO_MIXTURE",
      filler: { required: false, shadeLevelsDarker: null, ratio: null, minutes: null },
      powder: null,
      warnings: [...warnings, "المسامية غير محددة في التشخيص؛ لا تُعرض توصية خلط قبل تسجيلها."],
      adoptedWorkingRule: ADOPTED_POROSITY_RULE,
      sourceBasis: "CROSS_BRAND_CONSENSUS",
      approved_for_formula_execution: false, canExport: false, canPrint: false
    };
  }

  const highPorosity = input.porosity === "HIGH";
  const damaged = input.hairCondition === "DAMAGED" || input.hairCondition === "PREVIOUSLY_BURNT";
  if (highPorosity) warnings.push("المسامية العالية: خفض Vol درجة واحدة (مثال 30 إلى 20) وتشييك كل 5 دقائق؛ لا يُفترض حد أقصى للوقت.");
  if (damaged) warnings.push("الشعر التالف أو المحروق سابقاً: ممنوع 30 و40 Vol، والحد الأقصى 20 Vol؛ استخدمي صحنين صغيرين دون افتراض أوزان.");

  const powder = input.lighteningUse === "FULL_HEAD"
    ? { name: "I-Blonde Super 9", use: "تفتيح قوي للراس الكامل", scalpAllowed: null }
    : input.lighteningUse === "POST_LIGHTENING_YELLOW_CLEANUP"
      ? { name: "I-Blonde Ultra Violet", use: "تنظيف الاصفرار بعد التفتيح", scalpAllowed: null }
      : { name: "I-Blonde Freehand Clay", use: "فري هاند وبلاياج خارج الفروة فقط", scalpAllowed: false };

  return {
    status: "DRAFT_ADOPTED_INTERNAL_RULE",
    developerAdjustment: highPorosity ? { fromVol: 30, toVol: 20 } : null,
    developerMaximumVol: damaged ? 20 : null,
    checkEveryMinutes: highPorosity ? 5 : null,
    maximumProcessingMinutes: null,
    mixingPlan: damaged ? "TWO_SMALL_BOWLS_NO_UNSPECIFIED_GRAMS" : "STANDARD_BOWL",
    filler: { required: highPorosity, shadeLevelsDarker: highPorosity ? 2 : null, ratio: highPorosity ? "1:1" : null, minutes: highPorosity ? 10 : null },
    powder,
    warnings,
    adoptedWorkingRule: ADOPTED_POROSITY_RULE,
    sourceBasis: "CROSS_BRAND_CONSENSUS",
    approved_for_formula_execution: false, canExport: false, canPrint: false
  };
}
