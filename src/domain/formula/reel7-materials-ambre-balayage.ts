export type Reel7Status = "BLOCKED_UNKNOWN";

export type Reel7Rule = "AWR-220" | "AWR-221" | "AWR-222" | "AWR-223";

export interface Reel7TraceStep {
  step: number;
  rule: Reel7Rule;
  detail: string;
}

export interface Reel7MaterialsResult {
  status: Reel7Status;
  formula: null;
  weights: null;
  grams: null;
  calculationBasis: null;
}

export interface Reel7TechniqueResult {
  name: "Ambre" | "Balayage";
  status: Reel7Status;
  applicationSteps: null;
  weights: null;
  processingTime: null;
}

export interface Reel7OxidantInput {
  percent: 6 | 9;
  vol: 20 | 30;
  source: "REEL";
  inputOnly: true;
}

export interface Reel7MaterialsAndTechniqueResult {
  materials: Reel7MaterialsResult;
  techniques: Reel7TechniqueResult[];
  oxidant: {
    inputs: Reel7OxidantInput[];
    selected: null;
    compatibilityStatus: Reel7Status;
    passedToAwr017: false;
    grams: null;
  };
  brandBoundary: {
    reelBrands: ["C.D.C", "Elgon"];
    projectBrand: "Elgon";
    status: Reel7Status;
    cdcRulesTransferred: false;
    catalogsMixed: false;
  };
  trace: Reel7TraceStep[];
  executionAuthorized: false;
}

export function evaluateReel7MaterialsAndTechnique(): Reel7MaterialsAndTechniqueResult {
  const trace: Reel7TraceStep[] = [];
  const record = (rule: Reel7Rule, detail: string): void => {
    trace.push({ step: trace.length + 1, rule, detail });
  };

  const materials: Reel7MaterialsResult = {
    status: "BLOCKED_UNKNOWN",
    formula: null,
    weights: null,
    grams: null,
    calculationBasis: null,
  };
  record(
    "AWR-220",
    "AWR-220 BLOCKED/UNKNOWN: حساب كمية المواد غير مدعوم بمعادلة Elgon موثقة أو أوزان أو غرامات؛ لا توجد معادلة طول × كثافة ولا حساب بديل.",
  );

  const techniques: Reel7TechniqueResult[] = [
    { name: "Ambre", status: "BLOCKED_UNKNOWN", applicationSteps: null, weights: null, processingTime: null },
    { name: "Balayage", status: "BLOCKED_UNKNOWN", applicationSteps: null, weights: null, processingTime: null },
  ];
  record(
    "AWR-221",
    "AWR-221 BLOCKED/UNKNOWN: Ambre وBalayage اسما تقنيتين من الريل فقط؛ لا خطوات Elgon أو أوزان أو أوقات موثقة.",
  );

  const oxidantInputs: Reel7OxidantInput[] = [
    { percent: 6, vol: 20, source: "REEL", inputOnly: true },
    { percent: 9, vol: 30, source: "REEL", inputOnly: true },
  ];
  const oxidant = {
    inputs: oxidantInputs,
    selected: null,
    compatibilityStatus: "BLOCKED_UNKNOWN" as const,
    passedToAwr017: false as const,
    grams: null,
  };
  record(
    "AWR-222",
    "AWR-222: سُجل 6% = 20 Vol و9% = 30 Vol كمدخلين منقولين عن الريل فقط؛ التوافق BLOCKED/UNKNOWN. لا اختيار تلقائي، لا تمرير إلى AWR-017، ولا غرامات.",
  );

  const brandBoundary: Reel7MaterialsAndTechniqueResult["brandBoundary"] = {
    reelBrands: ["C.D.C", "Elgon"],
    projectBrand: "Elgon",
    status: "BLOCKED_UNKNOWN",
    cdcRulesTransferred: false,
    catalogsMixed: false,
  };
  record(
    "AWR-223",
    "AWR-223 BLOCKED/UNKNOWN: ذكر C.D.C مع Elgon لا يجيز نقل قواعد C.D.C إلى Elgon أو خلط الكتالوجات؛ المشروع Elgon فقط.",
  );

  return {
    materials,
    techniques,
    oxidant,
    brandBoundary,
    trace,
    executionAuthorized: false,
  };
}
