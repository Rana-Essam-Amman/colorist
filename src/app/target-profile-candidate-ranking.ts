import { decideDyeDeveloper } from "./dye-developer-decision.js";
import { isTargetZoneId } from "./target-candidate-ranking-core.js";
import type { TargetProfile, TargetSimulationDiagnosis, TargetCandidateSimulation, SimulationMixPart } from "./target-candidate-ranking-core.js";
import { candidateDiluterEntry, candidatePercentages, mainOnlyPercentages, rankShadeCandidates, selectSupportShade } from "./target-candidate-ranking-core.js";
export { TARGET_CANDIDATE_RANKING_POLICY, isTargetZoneId } from "./target-candidate-ranking-core.js";
export type { TargetZoneId, TargetProfile, TargetSimulationDiagnosis, CandidateReason, RankedShadeCandidate, SimulationMixPart, TargetCandidateSimulation } from "./target-candidate-ranking-core.js";

function roundTenths(value: number): number {
  return Math.round(value * 10) / 10;
}

function allocation(total: number, percentages: readonly [number, number, number]): [number, number, number] {
  const raw = percentages.map((percentage) => total * percentage / 100);
  const rounded: [number, number, number] = [roundTenths(raw[0] ?? 0), roundTenths(raw[1] ?? 0), roundTenths(raw[2] ?? 0)];
  const remainder = roundTenths(total - rounded.reduce((sum, value) => sum + value, 0));
  rounded[0] = roundTenths((rounded[0] ?? 0) + remainder);
  return rounded;
}

function incompleteDiagnosis(diagnosis: TargetSimulationDiagnosis): string[] {
  const incomplete: string[] = [];
  if (diagnosis.greyPercentage === undefined) incomplete.push("نسبة الشيب غير معروفة");
  if (!diagnosis.porosity || diagnosis.porosity === "UNKNOWN") incomplete.push("مسامية الشعر غير معروفة");
  if (!diagnosis.zoneLevels || diagnosis.zoneLevels.length === 0) incomplete.push("قراءات إضافية داخل المنطقة المختارة غير موثقة");
  return incomplete;
}

/** Score weights: level proximity 20, primary 40, secondary 15, muting 15, saturation fit 10, lift feasibility 10; single-reflection saturation penalty 12. */
export function simulateTargetCandidates(
  target: TargetProfile,
  diagnosis: TargetSimulationDiagnosis,
): TargetCandidateSimulation {
  if (target.source !== "EMPLOYEE_CONFIRMED" ||
      !isTargetZoneId(target.zoneId) ||
      !Number.isFinite(target.targetLevel) || target.targetLevel < 1 || target.targetLevel > 10 ||
      !Number.isInteger(target.primaryReflection) || target.primaryReflection < 0 || target.primaryReflection > 9 ||
      (target.secondaryReflection !== undefined && (!Number.isInteger(target.secondaryReflection) || target.secondaryReflection < 0 || target.secondaryReflection > 9)) ||
      (target.mutingReflection !== undefined && (!Number.isInteger(target.mutingReflection) || target.mutingReflection < 0 || target.mutingReflection > 9)) ||
      !["low", "medium-low", "medium", "high"].includes(target.saturation) ||
      !Number.isFinite(diagnosis.currentLevel) ||
      (diagnosis.dyeGrams !== undefined && diagnosis.dyeGrams !== null &&
        (!Number.isFinite(diagnosis.dyeGrams) || diagnosis.dyeGrams <= 0)) ||
      (diagnosis.greyPercentage !== undefined && (!Number.isFinite(diagnosis.greyPercentage) || diagnosis.greyPercentage < 0 || diagnosis.greyPercentage > 100)) ||
      (diagnosis.mutingStrength !== undefined && (!Number.isFinite(diagnosis.mutingStrength) || diagnosis.mutingStrength < 0 || diagnosis.mutingStrength > 10)) ||
      (diagnosis.zoneLevels !== undefined && diagnosis.zoneLevels.some((level) => !Number.isFinite(level) || level < 1 || level > 10))) {
    const invalidWeight = diagnosis.dyeGrams !== undefined && diagnosis.dyeGrams !== null &&
      (!Number.isFinite(diagnosis.dyeGrams) || diagnosis.dyeGrams <= 0);
    return {
      status: "BLOCKED", targetProfile: target, rankedCandidates: [], mix: null,
      totalDyeGrams: null, developerGrams: null,
      reasonCodes: [invalidWeight ? "INVALID_DYE_GRAMS" : "INVALID_SIMULATION_INPUT"], developer: null,
      incompleteInputs: [], explanation: [invalidWeight
        ? "وزن الصبغة غير صالح؛ أدخلي رقماً أكبر من صفر أو اتركيه فارغاً للمحاكاة بالنسب فقط."
        : "مدخلات الهدف أو التشخيص غير صالحة؛ لم يتم توليد مرشحين."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      executionAllowed: false, exportAllowed: false, printAllowed: false,
    };
  }

  const incompleteInputs = incompleteDiagnosis(diagnosis);
  const rankedCandidates = rankShadeCandidates(target, diagnosis);
  const topMain = rankedCandidates[0];
  const support = selectSupportShade(target);
  const supportRequired = target.secondaryReflection !== undefined || target.mutingReflection !== undefined;
  const zoneLevels = diagnosis.zoneLevels && diagnosis.zoneLevels.length > 0
    ? diagnosis.zoneLevels : [diagnosis.currentLevel];
  const liftNeeded = zoneLevels.some((currentLevel) => target.targetLevel > currentLevel);
  if (diagnosis.hairHistory !== "NATURAL" && liftNeeded) {
    return {
      status: "CONSULTATION_REQUIRED", targetProfile: target, rankedCandidates, mix: null,
      totalDyeGrams: null, developerGrams: null, reasonCodes: ["CONSULTATION_REQUIRED"], developer: null,
      incompleteInputs, explanation: ["الشعر مصبوغ أو مفتّح سابقاً والهدف أفتح؛ يلزم مسار استشارة وإعادة تشخيص، ولا تُعرض خلطة أو توصية بليتش."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      executionAllowed: false, exportAllowed: false, printAllowed: false,
    };
  }
  if (!topMain || (supportRequired && !support) || !candidateDiluterEntry) {
    return {
      status: "BLOCKED", targetProfile: target, rankedCandidates, mix: null,
      totalDyeGrams: null, developerGrams: null, reasonCodes: ["NO_CATALOG_ROLE_AVAILABLE"], developer: null,
      incompleteInputs, explanation: ["لم تتوفر أدوار Main وSupport و0/0 Diluter من إدخالات الكتالوج المطلوبة؛ المحاكاة محجوبة."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      executionAllowed: false, exportAllowed: false, printAllowed: false,
    };
  }

  const percentages = support
    ? candidatePercentages(target.saturation, diagnosis.mutingStrength)
    : mainOnlyPercentages();
  const grams: [number | null, number | null, number | null] =
    diagnosis.dyeGrams === undefined || diagnosis.dyeGrams === null
      ? [null, null, null] : allocation(diagnosis.dyeGrams, percentages);
  const mix: SimulationMixPart[] = [
    { role: "Main", code: topMain.code, percentage: percentages[0], grams: grams[0] },
  ];
  if (support && percentages[1] > 0) {
    mix.push({ role: "Support", code: support.code, percentage: percentages[1], grams: grams[1] });
  }
  if (percentages[2] > 0) {
    mix.push({ role: "Diluter", code: candidateDiluterEntry.code, percentage: percentages[2], grams: grams[2] });
  }
  const greyPercentage = diagnosis.greyPercentage;
  const zoneLevelsAgree = zoneLevels.every((level) => level === zoneLevels[0]);
  const developerCurrentLevel = zoneLevels[0] ?? diagnosis.currentLevel;
  const developerDecision = greyPercentage === undefined || !zoneLevelsAgree ||
    diagnosis.dyeGrams === undefined || diagnosis.dyeGrams === null ? null : decideDyeDeveloper({
    serviceType: "DYE",
    hairHistory: diagnosis.hairHistory,
    currentLevel: developerCurrentLevel,
    targetLevel: target.targetLevel,
    greyPercentage,
    greyStrategy: diagnosis.greyStrategy ?? null,
    stubbornGrey: false,
    hairTexture: "UNKNOWN",
    hairResistance: "UNKNOWN",
    porosity: diagnosis.porosity ?? "UNKNOWN",
    hairCondition: "UNKNOWN",
    dyeGrams: diagnosis.dyeGrams,
  });
  const developer: TargetCandidateSimulation["developer"] = developerDecision?.status === "selected" ? {
    volume: developerDecision.developerVolume,
    grams: developerDecision.developerGrams,
    ratio: "1:1",
    timeMinutes: developerDecision.processingWindowMinutes,
  } : null;
  const explanation = [
    "المستوى الكسري هدف بصري مركّب وليس درجة كتالوج مستقلة.",
    "هذه محاكاة ترتيب تعليمية وليست وصفة تنفيذ أو قاعدة رسمية من Elgon.",
    "النسب ناتجة عن سياسة معايرة داخلية مؤقتة تتغير حسب التشبع وقوة التغبير.",
    ...(developer ? [`سياسة المطوّر الحالية: ${developer.volume} Vol بنسبة 1:1 ووقت ${developer.timeMinutes?.min}-${developer.timeMinutes?.max} دقيقة.`] : ["لم تُعرض توصية أكسجين أو وقت لأن مدخلات سياسة المطوّر غير مكتملة أو تتطلب تقييماً."]),
    ...(diagnosis.dyeGrams === undefined || diagnosis.dyeGrams === null
      ? ["لم يُدخل وزن الصبغة؛ عُرضت النسب والترتيب والتفسير دون غرامات، ويظل إجمالي الصبغة وغرامات المطوّر غير متاحين."] : []),
    ...(incompleteInputs.length > 0 ? [`المحاكاة مؤقتة؛ المدخلات الناقصة: ${incompleteInputs.join("، ")}.`] : ["اكتملت مدخلات التشخيص المطلوبة لهذه المحاكاة، مع بقاء التنفيذ مغلقاً."]),
    ...(!zoneLevelsAgree ? ["قراءات المستوى داخل المنطقة المختارة غير متطابقة؛ لم يُحسم قرار الأكسجين والوقت."] : []),
  ];
  return {
    status: "SIMULATION_ONLY", targetProfile: target, rankedCandidates, mix,
    totalDyeGrams: diagnosis.dyeGrams ?? null,
    developerGrams: developer?.grams ?? null,
    reasonCodes: [], developer,
    incompleteInputs, explanation, approvedForFormulaExecution: false,
    developerGramsConfirmed: null, executionAllowed: false, exportAllowed: false, printAllowed: false,
  };
}
