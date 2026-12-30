import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { parseReflectionDigits } from "./target-candidate-ranking-core.js";
import type { TargetProfile } from "./target-profile-candidate-ranking.js";
import type { EvidenceProvenance, HairDiagnosisSnapshot } from "./inference-evidence-contracts.js";
import type { RankedFormulaCandidate, FormulaCandidateGeneratorZoneResult } from "./formula-candidate-generator-shadow.js";
import type { ServicePlannerZoneDecision } from "./service-planner-shadow.js";

export type UnderlyingWarmth = "LOW" | "MEDIUM" | "HIGH";
export type DirectionalLevel = "DARKER_THAN_TARGET" | "NEAR_TARGET" | "LIGHTER_THAN_TARGET" | "INDETERMINATE";
export type DirectionalReflection = "WARMER_THAN_TARGET" | "NEAR_TARGET" | "COOLER_THAN_TARGET" | "INDETERMINATE";
export type DirectionalSaturation = "STRONGER_THAN_TARGET" | "NEAR_TARGET" | "SOFTER_THAN_TARGET" | "INDETERMINATE";
export type DirectionalRisk = "LOW" | "MEDIUM" | "HIGH" | "INDETERMINATE";
export type GreyCoverageRisk = "LOW" | "MEDIUM" | "HIGH" | "UNCONFIRMED";

export interface DirectionalOutcomeEstimate {
  candidateId: string;
  candidateRank: number;
  mainCode: string;
  levelDirection: DirectionalLevel;
  reflectionDirection: DirectionalReflection;
  saturationDirection: DirectionalSaturation;
  greyCoverageRisk: GreyCoverageRisk;
  warmthBreakthroughRisk: DirectionalRisk;
  darknessRisk: DirectionalRisk;
  lightnessRisk: DirectionalRisk;
  bandingRisk: DirectionalRisk;
  confidence: number;
  confidenceReasons: readonly string[];
  reasons: readonly string[];
  assumptions: readonly string[];
  evidence: readonly EvidenceProvenance[];
  isIncomplete: boolean;
  calibrationStatus: "UNCALIBRATED_SHADOW";
  approvedForFormulaExecution: false;
  developerVol: null;
  developerGrams: null;
}

export interface DirectionalOutcomeInput {
  targetProfile: TargetProfile;
  diagnosis: HairDiagnosisSnapshot;
  serviceDecision: ServicePlannerZoneDecision;
  candidate: RankedFormulaCandidate;
  underlyingWarmth?: UnderlyingWarmth;
  interZoneLevelSpread?: number;
}

const catalogEntries = catalog.entries;
const reflectionTemperature: Readonly<Record<number, "WARM" | "COOL" | "NEUTRAL">> = {
  0: "NEUTRAL", 1: "COOL", 2: "NEUTRAL", 3: "WARM", 4: "WARM",
  5: "WARM", 6: "WARM", 7: "COOL", 8: "NEUTRAL", 9: "COOL",
};
const temperatureEvidence: Readonly<Record<number, string>> = {
  0: "ESTIMATOR-THERMAL-001: Natural → NEUTRAL; name established by AWR-001/catalog.",
  1: "ESTIMATOR-THERMAL-001: Ash → COOL; name established by AWR-001.",
  2: "ESTIMATOR-THERMAL-001: Beige → NEUTRAL; name established by AWR-001.",
  3: "ESTIMATOR-THERMAL-001: Golden → WARM; name established by AWR-001; not equated with Yellow.",
  4: "ESTIMATOR-THERMAL-001: Copper → WARM; name established by AWR-001.",
  5: "ESTIMATOR-THERMAL-001: Red → WARM; name established by AWR-001.",
  6: "ESTIMATOR-THERMAL-001: Mahogany → WARM; name established by AWR-001.",
  7: "ESTIMATOR-THERMAL-001: Violet → COOL; name established by AWR-001.",
  8: "ESTIMATOR-THERMAL-001: Brown → NEUTRAL; name established by catalog family/code patterns.",
  9: "ESTIMATOR-THERMAL-001: Olive → COOL; name established by catalog family/code patterns.",
};

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}
function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}
function entryFor(code: string) {
  return catalogEntries.find((entry) => entry.code === code);
}
function hasUnresolvedNatural(candidate: RankedFormulaCandidate): boolean {
  return candidate.unresolvedComponents.some((component) =>
    component.role === "NATURAL" && component.ratio === null);
}
function hasUnresolvedComponentRatio(candidate: RankedFormulaCandidate): boolean {
  return candidate.unresolvedComponents.some((component) => component.ratio === null);
}
function hasPorositySensitiveReflection(candidate: RankedFormulaCandidate): boolean {
  return candidate.components.some((component) => /^(\d{1,2})\/(55|555|44)$/.test(component.code));
}
function targetReflectionWeights(target: TargetProfile): Map<number, number> {
  const values = new Map<number, number>();
  values.set(target.primaryReflection, 2);
  if (target.secondaryReflection !== undefined) values.set(target.secondaryReflection,
    (values.get(target.secondaryReflection) ?? 0) + 1);
  if (target.mutingReflection !== undefined) values.set(target.mutingReflection,
    (values.get(target.mutingReflection) ?? 0) + 0.5);
  return values;
}
function candidateReflectionWeights(candidate: RankedFormulaCandidate): Map<number, number> {
  const values = new Map<number, number>();
  for (const component of candidate.components) {
    if (component.shadowRole === "DILUTER" || component.shadowRole === "NATURAL") continue;
    const digits = parseReflectionDigits(component.code);
    for (let index = 0; index < digits.length; index += 1) {
      const digit = digits[index];
      if (digit === undefined) continue;
      const positionalWeight = index === 0 ? 2 : index === 1 ? 1 : 0.5;
      values.set(digit, (values.get(digit) ?? 0) + component.ratio * positionalWeight);
    }
  }
  return values;
}
function temperatureScore(weights: ReadonlyMap<number, number>): number | null {
  let total = 0;
  let weighted = 0;
  for (const [digit, weight] of weights) {
    const temperature = reflectionTemperature[digit];
    if (temperature === undefined) return null;
    total += weight;
    weighted += weight * (temperature === "WARM" ? 1 : temperature === "COOL" ? -1 : 0);
  }
  return total > 0 ? weighted / total : null;
}
function reflectionDirection(target: TargetProfile, candidate: RankedFormulaCandidate): DirectionalReflection {
  const targetWeights = targetReflectionWeights(target);
  const candidateWeights = candidateReflectionWeights(candidate);
  const total = [...candidateWeights.values()].reduce((sum, value) => sum + value, 0);
  if (total <= 0) return "INDETERMINATE";
  const matched = [...candidateWeights].reduce((sum, [digit, weight]) =>
    sum + (targetWeights.has(digit) ? weight : 0), 0);
  if (matched / total >= 0.8) return "NEAR_TARGET";
  const targetTemperature = temperatureScore(targetWeights);
  const candidateTemperature = temperatureScore(candidateWeights);
  if (targetTemperature === null || candidateTemperature === null) return "INDETERMINATE";
  if (candidateTemperature - targetTemperature >= 0.35) return "WARMER_THAN_TARGET";
  if (targetTemperature - candidateTemperature >= 0.35) return "COOLER_THAN_TARGET";
  return "NEAR_TARGET";
}
function nominalLevel(candidate: RankedFormulaCandidate): { value: number | null; complete: boolean } {
  let weighted = 0;
  let total = 0;
  let complete = !hasUnresolvedComponentRatio(candidate);
  for (const component of candidate.components) {
    if (component.shadowRole === "DILUTER" || component.code === "0/0") continue;
    const entry = entryFor(component.code);
    if (entry === undefined || typeof entry.depth !== "number") {
      complete = false;
      continue;
    }
    weighted += entry.depth * component.ratio;
    total += component.ratio;
  }
  return { value: total > 0 ? weighted / total : null, complete };
}
function levelDirection(value: number | null, targetLevel: number): DirectionalLevel {
  if (value === null) return "INDETERMINATE";
  if (value < targetLevel - 0.5) return "DARKER_THAN_TARGET";
  if (value > targetLevel + 0.5) return "LIGHTER_THAN_TARGET";
  return "NEAR_TARGET";
}
function saturationDirection(target: TargetProfile, candidate: RankedFormulaCandidate): DirectionalSaturation {
  if (hasUnresolvedComponentRatio(candidate)) return "INDETERMINATE";
  const total = candidate.components.reduce((sum, part) => sum + part.ratio, 0);
  if (total <= 0 || candidate.components.some((part) =>
    part.shadowRole !== "DILUTER" && part.shadowRole !== "NATURAL" && entryFor(part.code) === undefined)) {
    return "INDETERMINATE";
  }
  const colorShare = candidate.components.reduce((sum, part) =>
    sum + (part.shadowRole === "DILUTER" || part.shadowRole === "NATURAL" ||
      part.shadowRole === "MUTING" ? 0 : part.ratio), 0) / total;
  // Existing V0.4.5 templates imply total chromatic shares of 85%, 90%, 95%, and 100%.
  // These remain provisional pressure references, not measured saturation values.
  const targetPressure: Readonly<Record<TargetProfile["saturation"], number>> = {
    low: 0.85, "medium-low": 0.9, medium: 0.95, high: 1,
  };
  const delta = colorShare - targetPressure[target.saturation];
  const boundaryTolerance = Number.EPSILON * 4;
  if (delta >= 0.1 - boundaryTolerance) return "STRONGER_THAN_TARGET";
  if (delta <= -0.1 + boundaryTolerance) return "SOFTER_THAN_TARGET";
  return "NEAR_TARGET";
}
function greyRisk(diagnosis: HairDiagnosisSnapshot, candidate: RankedFormulaCandidate): GreyCoverageRisk {
  if (diagnosis.greyPercentage === null || hasUnresolvedNatural(candidate)) return "UNCONFIRMED";
  if (diagnosis.greyPercentage === 0) return "LOW";
  if (diagnosis.greyPercentage > 70) return "HIGH";
  if (diagnosis.greyPercentage > 40) return "MEDIUM";
  return "MEDIUM";
}
function maxRisk(left: DirectionalRisk, right: DirectionalRisk): DirectionalRisk {
  const rank: Record<DirectionalRisk, number> = { INDETERMINATE: -1, LOW: 0, MEDIUM: 1, HIGH: 2 };
  return rank[left] >= rank[right] ? left : right;
}
function warmthRisk(input: DirectionalOutcomeInput): DirectionalRisk {
  if (input.underlyingWarmth === undefined) return "INDETERMINATE";
  const targetTemperature = temperatureScore(targetReflectionWeights(input.targetProfile));
  if (targetTemperature === null) return "INDETERMINATE";
  if (targetTemperature < 0) {
    if (input.underlyingWarmth === "HIGH") return "HIGH";
    if (input.underlyingWarmth === "MEDIUM") return "MEDIUM";
    return "LOW";
  }
  if (targetTemperature === 0 && input.underlyingWarmth === "HIGH") return "MEDIUM";
  return "LOW";
}
function bandingRisk(diagnosis: HairDiagnosisSnapshot, spread: number | undefined): DirectionalRisk {
  const historyRisk = diagnosis.dyeHistory === "PREVIOUSLY_COLORED" ||
    diagnosis.dyeHistory === "PREVIOUSLY_LIGHTENED" || diagnosis.previousLightening === true;
  const zoneRisk = spread !== undefined && spread >= 1;
  if (historyRisk && zoneRisk) return "HIGH";
  if (historyRisk || zoneRisk) return "MEDIUM";
  if (diagnosis.dyeHistory === "" || spread === undefined) return "INDETERMINATE";
  return "LOW";
}

export function estimateDirectionalOutcomeShadow(input: DirectionalOutcomeInput): DirectionalOutcomeEstimate {
  const { targetProfile, diagnosis, serviceDecision, candidate } = input;
  const assumptions: string[] = [
    "النتيجة اتجاه Shadow غير معاير؛ لا تمثل مستوى نهائياً أو نتيجة مقاسة.",
    "متوسط المستوى الاسمي موزون بعمق الكتالوج ونسب المكونات ذات المستوى المعروف فقط.",
    "وزن الانعكاس الأساسي 2 والثانوي 1 والمهدئ 0.5 فرضية ترتيبية داخلية PROVISIONAL.",
    "مؤشر ضغط التشبع وحواجز ±0.5 للمستوى و±0.1 للتشبع فرضيات داخلية PROVISIONAL وليست قياسات صالونية.",
    "لا تُستنتج صبغة تحتية من المستوى الحالي؛ underlyingWarmth قيمة ملاحظة اختيارية من الموظف.",
  ];
  const reasons: string[] = [];
  const confidenceReasons: string[] = [];
  const evidence: EvidenceProvenance[] = [
    { sourceKind: "ELGON_OFFICIAL", status: "VERIFIED", version: "AWR-001", confidence: 0.95,
      sourceRef: "docs/AWR-001-ELGON-MODA-STYLING-SHADE-CLASSIFICATION.md",
      notes: ["AWR-001 directly defines names .0–.7; .8 Brown and .9 Olive are supported by line-specific catalog family/code patterns. Family names do not establish a universal thermal scale."] },
    { sourceKind: "INTERNAL_CALIBRATION", status: "PROVISIONAL", version: "V0.5.0",
      confidence: 0.45, sourceRef: "src/app/target-candidate-ranking-core.ts",
      assumptions: ["وزن أساسي 2، ثانوي 1، مهدئ 0.5؛ لا يغير ترتيب المرشحين أو درجاتهم."] },
  ];
  const thermalDigits = [...new Set([
    ...targetReflectionWeights(targetProfile).keys(),
    ...candidateReflectionWeights(candidate).keys(),
  ])];
  for (const digit of thermalDigits) {
    const temperature = reflectionTemperature[digit] ?? "UNKNOWN";
    const note = temperatureEvidence[digit];
    if (temperature === "UNKNOWN" || note === undefined) continue;
    evidence.push({
      sourceKind: "INTERNAL_CALIBRATION",
      status: "PROVISIONAL",
      version: "V0.5.0",
      confidence: 0.45,
      sourceRef: digit === 1
        ? "docs/AWR-001-ELGON-MODA-STYLING-SHADE-CLASSIFICATION.md|docs/DIAGNOSIS_MIX_PLANNER_SHADOW.md"
        : digit === 4
          ? "docs/AWR-001-ELGON-MODA-STYLING-SHADE-CLASSIFICATION.md|docs/AWR-140-143-GENERAL-EDUCATIONAL-TECHNIQUES.md"
          : "docs/AWR-001-ELGON-MODA-STYLING-SHADE-CLASSIFICATION.md",
      assumptions: [note],
    });
  }
  const nominal = nominalLevel(candidate);
  let level = levelDirection(nominal.value, targetProfile.targetLevel);
  let reflection = reflectionDirection(targetProfile, candidate);
  let saturation = saturationDirection(targetProfile, candidate);
  const greyCoverageRisk = greyRisk(diagnosis, candidate);
  let warmthBreakthroughRisk = warmthRisk(input);
  let darknessRisk: DirectionalRisk = "LOW";
  let lightnessRisk: DirectionalRisk = "LOW";
  const banding = bandingRisk(diagnosis, input.interZoneLevelSpread);

  if (serviceDecision.action === "LIGHTEN_AND_TONE") {
    level = "INDETERMINATE";
    reflection = "INDETERMINATE";
    saturation = "INDETERMINATE";
    warmthBreakthroughRisk = "INDETERMINATE";
    reasons.push("LIGHTENING_RESULT_REQUIRED: لا يوجد تقدير خلطة نهائية قبل تسجيل مستوى التفتيح المحقق.");
  } else {
    if (nominal.value !== null) {
      const delta = nominal.value - targetProfile.targetLevel;
      if (delta <= -1) darknessRisk = "HIGH";
      else if (delta < -0.5) darknessRisk = "MEDIUM";
      if (delta >= 1) lightnessRisk = "HIGH";
      else if (delta > 0.5) lightnessRisk = "MEDIUM";
      reasons.push("تمت مقارنة المستوى الاسمي الموزون بهدف المنطقة؛ المعروض اتجاه فقط وليس مستوى نهائياً.");
      if (diagnosis.currentLevel !== null) {
        const currentDelta = nominal.value - diagnosis.currentLevel;
        reasons.push(currentDelta >= 0.5
          ? `العائلة الاسمية أفتح من المستوى الحالي ${diagnosis.currentLevel}؛ لا يثبت ذلك تحقق الرفع.`
          : currentDelta <= -0.5
            ? `العائلة الاسمية أغمق من المستوى الحالي ${diagnosis.currentLevel}؛ الاتجاه الاسمي يتسق مع الإيداع أو التعمق.`
            : `العائلة الاسمية قريبة من المستوى الحالي ${diagnosis.currentLevel}.`);
        if (serviceDecision.action === "LIFT_AND_DEPOSIT" && targetProfile.targetLevel > diagnosis.currentLevel + 0.5) {
          lightnessRisk = maxRisk(lightnessRisk, "MEDIUM");
          reasons.push("فعل LIFT_AND_DEPOSIT يحتاج رفعاً من المستوى الحالي؛ غياب Developer ونتيجة رفع مقاسة يبقيان خطر بلوغ الهدف متوسطاً على الأقل.");
        }
      } else {
        reasons.push("المستوى الحالي غير متوفر؛ لا يمكن مقارنة اتجاه العائلة به.");
      }
    } else {
      reasons.push("لا توجد مكونات ذات depth كافٍ لحساب مستوى اسمي.");
    }
  }
  if (input.underlyingWarmth !== undefined && warmthBreakthroughRisk === "INDETERMINATE") {
    reasons.push(`underlyingWarmth=${input.underlyingWarmth} مسجلة، لكن لا يوجد تصنيف حراري قابل للاستخدام للانعكاس المستهدف؛ يبقى خطر اختراق الدفء INDETERMINATE.`);
  } else if (input.underlyingWarmth === undefined) {
    reasons.push("underlyingWarmth غير مقدمة؛ خطر الدفء INDETERMINATE ولا يُستنتج من المستوى.");
  }
  if (greyCoverageRisk === "UNCONFIRMED") {
    reasons.push("الشيب أو نسبة NATURAL غير المحسومة يمنعان تأكيد التغطية؛ لا ادعاء بتغطية كاملة.");
  }
  if (hasUnresolvedNatural(candidate)) {
    reasons.push("عائلة اللون غير مكتملة: نسبة NATURAL غير محسومة؛ التقدير لا يؤكد تغطية الشيب.");
  }
  const uptakeUncertain = diagnosis.porosity === "HIGH" ||
    diagnosis.damage === "DRY_OR_SLIGHTLY_DAMAGED" ||
    diagnosis.damage === "CLEARLY_DAMAGED" || diagnosis.damage === "ELASTIC_OR_BREAKING";
  if (uptakeUncertain) {
    saturation = "INDETERMINATE";
    reasons.push("المسامية العالية أو الجفاف أو التلف قد يغير التقاط اللون؛ لا توجد معادلة ريبو كمية، لذلك بقي اتجاه التشبع INDETERMINATE.");
  }
  if (diagnosis.porosity === "HIGH" && hasPorositySensitiveReflection(candidate)) {
    darknessRisk = maxRisk(darknessRisk, "MEDIUM");
    reasons.push("المسامية العالية مع انعكاس /55 أو /555 أو /44 ترفع خطر الالتقاط والغمق إلى MEDIUM وفق نطاق قاعدة POROSITY_INTENSIVE_REFLECTION القائمة.");
  }
  if (diagnosis.porosity === "UNKNOWN" || diagnosis.porosity === null || diagnosis.damage === null) {
    reasons.push("بيانات المسامية أو حالة الشعر غير مكتملة؛ الثقة محدودة.");
  }
  if (diagnosis.dyeHistory === "PREVIOUSLY_COLORED" || diagnosis.dyeHistory === "PREVIOUSLY_LIGHTENED") {
    reasons.push("تاريخ الصبغة أو التفتيح السابق يرفع خطر اختلاف الالتقاط والباندينغ.");
  }
  if (input.interZoneLevelSpread !== undefined && input.interZoneLevelSpread >= 1) {
    reasons.push(`فرق مستويات المناطق ${input.interZoneLevelSpread.toFixed(2)} يرفع خطر الباندينغ.`);
  }
  if (!nominal.complete) reasons.push("بعض مكونات العائلة ليس لها depth معروف؛ المتوسط الاسمي جزئي.");
  if (!nominal.complete) confidenceReasons.push("نسبة مكون أو depth غير محسوم؛ التقدير الاسمي جزئي.");
  if (serviceDecision.developerVol === null) confidenceReasons.push("Developer غير محسوم؛ الثقة محدودة، خصوصاً مع LIFT_AND_DEPOSIT.");
  if (serviceDecision.action === "LIFT_AND_DEPOSIT") confidenceReasons.push("LIFT_AND_DEPOSIT يعتمد على رفع لم يُقَس هنا.");
  if (diagnosis.currentLevel === null) confidenceReasons.push("المستوى الحالي للمنطقة غير متوفر للمقارنة.");
  if (uptakeUncertain) confidenceReasons.push("المسامية أو الجفاف أو التلف قد يغيران التقاط اللون دون معامل كمي مثبت.");
  if (diagnosis.porosity === "UNKNOWN" || diagnosis.porosity === null || diagnosis.damage === null) confidenceReasons.push("بيانات المسامية أو حالة الشعر غير مكتملة.");
  if (diagnosis.dyeHistory !== "NATURAL") confidenceReasons.push("تاريخ الشعر غير الطبيعي يحد من قابلية نقل التقدير الاسمي.");
  if (input.interZoneLevelSpread !== undefined && input.interZoneLevelSpread >= 1) confidenceReasons.push("اختلاف المستويات بين المناطق يزيد عدم اليقين.");
  if (reflection === "INDETERMINATE") confidenceReasons.push("بعض أرقام الانعكاس بلا اسم مثبت أو بدليل متعارض؛ مساهمتها الحرارية INDETERMINATE.");
  if (saturation === "INDETERMINATE") confidenceReasons.push("مؤشر التشبع مؤقت أو بيانات المكونات لا تكفي لحسم الاتجاه.");
  if (input.underlyingWarmth === undefined) confidenceReasons.push("لم تُسجل ملاحظة الصباغ التحتي.");
  if (input.underlyingWarmth !== undefined && warmthBreakthroughRisk === "INDETERMINATE") {
    confidenceReasons.push("ملاحظة الصباغ التحتي موجودة لكن دلالة حرارة الهدف غير مثبتة.");
  }
  confidenceReasons.push("ESTIMATOR-THERMAL-001 تصنيف حراري مؤقت مشتق من أسماء الانعكاس؛ يخضع للمعايرة ولا يفتح التنفيذ.");
  if (serviceDecision.action === "LIGHTEN_AND_TONE") confidenceReasons.push("نتيجة التفتيح لم تسجل بعد؛ جميع اتجاهات الخلطة INDETERMINATE.");
  const diagnosisConfidence = diagnosis.confidence ?? 0.35;
  let confidence = Math.min(diagnosisConfidence, serviceDecision.confidence, 0.7);
  confidence -= confidenceReasons.length * 0.07;
  confidence = Math.round(clamp(confidence) * 10000) / 10000;
  evidence.push({ sourceKind: "INTERNAL_CALIBRATION", status: "PROVISIONAL", version: "V0.5.0",
    confidence, sourceRef: "src/app/directional-outcome-estimator-shadow.ts",
    assumptions: ["مخاطر الالتقاط والباندينغ والتشبع اتجاهات Shadow غير معايرة."] });
  if (reflection === "NEAR_TARGET") {
    reasons.push("تطابق أرقام الانعكاس يحقق NEAR_TARGET وفق وزن التطابق؛ التصنيف الحراري المستخدم مؤقت Shadow.");
  }
  if (reflection === "INDETERMINATE") {
    const unknownDigits = unique([...targetReflectionWeights(targetProfile).keys(), ...candidateReflectionWeights(candidate).keys()]
      .filter((digit) => reflectionTemperature[digit] === undefined).map(String));
    reasons.push(`الدلالة الحرارية غير محسومة للأرقام: ${unknownDigits.join(", ") || "لا توجد أرقام انعكاس قابلة للمقارنة"}.`);
  }
  return {
    candidateId: `${candidate.zoneId}:${candidate.rank}:${candidate.mainCode}`,
    candidateRank: candidate.rank,
    mainCode: candidate.mainCode,
    levelDirection: level,
    reflectionDirection: reflection,
    saturationDirection: saturation,
    greyCoverageRisk,
    warmthBreakthroughRisk,
    darknessRisk,
    lightnessRisk,
    bandingRisk: banding,
    confidence,
    confidenceReasons: unique(confidenceReasons),
    reasons: unique(reasons),
    assumptions: unique(assumptions),
    evidence,
    isIncomplete: !nominal.complete ||
      serviceDecision.action === "LIGHTEN_AND_TONE" || reflection === "INDETERMINATE" || saturation === "INDETERMINATE",
    calibrationStatus: "UNCALIBRATED_SHADOW",
    approvedForFormulaExecution: false,
    developerVol: null,
    developerGrams: null,
  };
}

export function estimateDirectionalOutcomesForZoneShadow(input: {
  targetProfile: TargetProfile;
  diagnosis: HairDiagnosisSnapshot;
  serviceDecision: ServicePlannerZoneDecision;
  formulaCandidates: FormulaCandidateGeneratorZoneResult;
  underlyingWarmth?: UnderlyingWarmth;
  interZoneLevelSpread?: number;
}): DirectionalOutcomeEstimate[] {
  if (input.formulaCandidates.status === "LIGHTENING_RESULT_REQUIRED" ||
      input.formulaCandidates.status === "CONSULTATION_REQUIRED" ||
      input.formulaCandidates.status === "BLOCKED") return [];
  return input.formulaCandidates.candidates.map((candidate) =>
    estimateDirectionalOutcomeShadow({ ...input, candidate }));
}
