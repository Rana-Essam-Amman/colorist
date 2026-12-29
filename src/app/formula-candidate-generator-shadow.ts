import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import {
  candidatePercentages, parseReflectionDigits, rankCatalogShadeCandidates, rankShadeCandidates,
  selectShadeForReflection, selectSupportShade, TARGET_CANDIDATE_RANKING_POLICY,
  type CatalogEntry, type RankedShadeCandidate, type TargetProfile, type TargetSimulationDiagnosis,
} from "./target-candidate-ranking-core.js";
import type { EvidenceProvenance, FormulaCandidateComponent, FormulaCandidateSnapshot, HairDiagnosisSnapshot } from "./inference-evidence-contracts.js";
import type { ServicePlannerZoneDecision } from "./service-planner-shadow.js";

import type { GreyCoverageStrategy } from "./service-planner-shadow.js";
export type { GreyCoverageStrategy } from "./service-planner-shadow.js";
export type ShadowComponentRole = "MAIN" | "SUPPORT" | "MUTING" | "DILUTER" | "NATURAL";
export type CandidateGeneratorStatus = "GENERATED" | "GENERATED_INCOMPLETE_FAMILY" | "BLOCKED" | "LIGHTENING_RESULT_REQUIRED" | "CONSULTATION_REQUIRED";
export interface FormulaCandidateGeneratorInput {
  targetProfile: TargetProfile;
  diagnosis: HairDiagnosisSnapshot;
  serviceDecision: ServicePlannerZoneDecision;
  greyStrategy?: GreyCoverageStrategy;
}
export interface ShadowFormulaComponent extends FormulaCandidateComponent { shadowRole: ShadowComponentRole; }
export interface UnresolvedShadowComponent {
  role: "NATURAL";
  ratio: null;
  reason: "NATURAL_RATIO_DISPUTED";
}
export interface RankedFormulaCandidate extends FormulaCandidateSnapshot {
  components: readonly ShadowFormulaComponent[];
  completionStatus: "COMPLETE" | "INCOMPLETE_CONDITIONAL_FAMILY";
  unresolvedComponents: readonly UnresolvedShadowComponent[];
  rank: number;
  score: number;
  mainCode: string;
  conditionalOnGreyStrategy: boolean;
}
export interface FormulaCandidateGeneratorZoneResult {
  zoneId: TargetProfile["zoneId"];
  action: ServicePlannerZoneDecision["action"];
  role: ServicePlannerZoneDecision["role"];
  status: CandidateGeneratorStatus;
  candidates: readonly RankedFormulaCandidate[];
  blockReasons: readonly string[];
  excludedFamilySummary: Readonly<Record<string, number>>;
  conditionalTonerCodes: readonly string[];
  requiredStage: string | null;
  naturalRatioStatus: "NOT_REQUIRED" | "NOT_APPLICABLE" | "DISPUTED";
  evidence: readonly EvidenceProvenance[];
  confidence: number;
  assumptions: readonly string[];
  developerVol: null;
  developerGrams: null;
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
}
export interface FormulaCandidateGeneratorResult {
  zones: readonly FormulaCandidateGeneratorZoneResult[];
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
}
interface CandidatePart {
  entry: CatalogEntry;
  shadowRole: ShadowComponentRole;
  contractRole: FormulaCandidateComponent["role"];
  percentage: number;
}
interface CandidateDraft {
  main: RankedShadeCandidate;
  parts: readonly CandidatePart[];
  template: string;
  templateOrder: number;
  acceptance: readonly string[];
  conditionalOnGreyStrategy: boolean;
}
const MAX_CANDIDATES = 6;
const MAX_VARIANTS_PER_MAIN = 2;
const LOW_SATURATION = new Set(["low", "medium-low"]);
const tonerEntries = catalog.entries.filter((entry) =>
  entry.entryType === "shade" && entry.family === "Toners" && typeof entry.depth === "number");
const shadeEntries = catalog.entries.filter((entry) => entry.entryType === "shade" && typeof entry.depth === "number");
const diluterCatalogEntry = catalog.entries.find((entry) =>
  entry.entryType === "auxiliary_color_product" && entry.code === "0/0");
const catalogCodes = new Set(catalog.entries.map((entry) => entry.code));

function policyEvidence(assumption: string, status: "PROVISIONAL" | "DISPUTED", confidence: number): EvidenceProvenance {
  return { sourceKind: "INTERNAL_CALIBRATION", status, version: "V0.4.8", confidence, assumptions: [assumption] };
}
function diagnosisForRanking(diagnosis: HairDiagnosisSnapshot, target: TargetProfile): TargetSimulationDiagnosis {
  const hairHistory = diagnosis.previousLightening === true || diagnosis.dyeHistory === "PREVIOUSLY_LIGHTENED"
    ? "PREVIOUSLY_LIGHTENED"
    : diagnosis.dyeHistory === "NATURAL" ? "NATURAL" : "PREVIOUSLY_COLORED";
  return {
    currentLevel: diagnosis.currentLevel ?? target.targetLevel,
    hairHistory,
    ...(diagnosis.greyPercentage === null ? {} : { greyPercentage: diagnosis.greyPercentage }),
    ...(diagnosis.porosity === null ? {} : { porosity: diagnosis.porosity }),
  };
}
function normalizePercentages(values: readonly number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return [];
  const normalized = values.map((value) => Math.round((value / total) * 10000) / 100);
  const roundedTotal = normalized.reduce((sum, value) => sum + value, 0);
  normalized[0] = Math.round(((normalized[0] ?? 0) + 100 - roundedTotal) * 100) / 100;
  return normalized;
}
function makePart(entry: CatalogEntry, shadowRole: ShadowComponentRole, percentage: number): CandidatePart {
  const contractRole: FormulaCandidateComponent["role"] =
    shadowRole === "MAIN" ? "MAIN" : shadowRole === "SUPPORT" ? "SUPPORT" :
    shadowRole === "DILUTER" ? "DILUTER" : "OTHER";
  return { entry, shadowRole, contractRole, percentage };
}
function makeCandidate(
  input: FormulaCandidateGeneratorInput, main: RankedShadeCandidate, parts: readonly CandidatePart[],
  template: string, acceptance: readonly string[], conditionalOnGreyStrategy: boolean,
  extraEvidence: readonly EvidenceProvenance[],
  unresolvedNatural: boolean,
): RankedFormulaCandidate {
  const reasons = main.reasonDetails;
  return {
    zoneId: input.diagnosis.zoneId,
    components: parts.map((part) => ({
      code: part.entry.code, role: part.contractRole, shadowRole: part.shadowRole,
      ratio: part.percentage, grams: null,
    })),
    developerVol: null, developerGrams: null,
    policyRef: `${TARGET_CANDIDATE_RANKING_POLICY.id}:${template}`,
    acceptanceReasons: [
      ...reasons.filter((reason) => reason.outcome === "positive"),
      ...acceptance,
      ...(unresolvedNatural ? [
        "Natural component and its ratio are unresolved; full grey coverage is not confirmed, so this is an incomplete conditional color family, not a final formula.",
      ] : []),
      ...parts.slice(1).map((part) => part.shadowRole === "DILUTER"
        ? "0/0 مخفف اختياري لتقليل التشبع ضمن قالب معايرة مؤقت."
        : `المكوّن ${part.entry.code} يدعم دور ${part.shadowRole} وفق أرقام الانعكاس في الكود.`),
      ...extraEvidence.map((item) => item.assumptions?.[0] ?? "V048_PROVISIONAL_TEMPLATE"),
    ],
    lossReasons: reasons.filter((reason) => reason.outcome === "negative"),
    evidence: [...input.diagnosis.evidence, ...input.serviceDecision.evidence, ...extraEvidence],
    completionStatus: unresolvedNatural ? "INCOMPLETE_CONDITIONAL_FAMILY" : "COMPLETE",
    unresolvedComponents: unresolvedNatural
      ? [{ role: "NATURAL", ratio: null, reason: "NATURAL_RATIO_DISPUTED" }]
      : [],
    rank: main.rank, score: main.score, mainCode: main.code, conditionalOnGreyStrategy,
  };
}
function excludedSummary(target: TargetProfile): Record<string, number> {
  const noPrimary = shadeEntries.filter((entry) => !parseReflectionDigits(entry.code).includes(target.primaryReflection)).length;
  return {
    "NO_PRIMARY_REFLECTION_MATCH": noPrimary,
    "TONERS_EXCLUDED_FROM_DYE": tonerEntries.length,
    "CHROMA_AND_ULTRA_BLONDES_EXCLUDED_FROM_GENERAL_DYE": shadeEntries.filter((entry) =>
      entry.family === "Chroma" || entry.family === "Ultra Blondes").length,
  };
}
function buildDyeDrafts(input: FormulaCandidateGeneratorInput, conditionalGrey: boolean): CandidateDraft[] {
  const { targetProfile: target, diagnosis } = input;
  const ranked = rankShadeCandidates(target, diagnosisForRanking(diagnosis, target));
  if (ranked.length === 0) return [];
  const support = target.secondaryReflection === undefined ? undefined : selectSupportShade(target);
  const muting = target.secondaryReflection === undefined && target.mutingReflection !== undefined
    ? selectShadeForReflection(target, target.mutingReflection) : undefined;
  const drafts: CandidateDraft[] = [];
  for (const main of ranked.slice(0, MAX_CANDIDATES)) {
    const mainEntry = catalog.entries.find((entry) => entry.entryType === "shade" && entry.code === main.code);
    if (!mainEntry) continue;
    const selectedSupport = support && support.code !== main.code ? support : undefined;
    const selectedMuting = !selectedSupport && muting && muting.code !== main.code ? muting : undefined;
    const ratios = candidatePercentages(target.saturation);
    if (selectedSupport && ratios[2] > 0 && diluterCatalogEntry) {
      const parts = [
        makePart(mainEntry, "MAIN", ratios[0]),
        makePart(selectedSupport, "SUPPORT", ratios[1]),
        ...(ratios[2] > 0 ? [makePart(diluterCatalogEntry, "DILUTER", ratios[2])] : []),
      ].filter((part) => part.percentage > 0);
      drafts.push({ main, parts, template: "V045_RATIO_WITH_0_0", templateOrder: 0,
        acceptance: ["التشبع منخفض؛ يسمح القالب المؤقت بمخفف 0/0."], conditionalOnGreyStrategy: conditionalGrey });
    } else if (selectedSupport) {
      const percentages = normalizePercentages(candidatePercentages(target.saturation).slice(0, 2));
      drafts.push({ main, parts: [
        makePart(mainEntry, "MAIN", percentages[0] ?? 100),
        makePart(selectedSupport, "SUPPORT", percentages[1] ?? 0),
      ].filter((part) => part.percentage > 0), template: "V045_MAIN_SUPPORT_NORMALIZED", templateOrder: 0,
        acceptance: [target.saturation === "high" ? "التشبع مرتفع؛ تم تفضيل الدعم وتقليل التخفيف." : "تمت مواءمة الدعم مع الانعكاس الثانوي المطلوب."],
        conditionalOnGreyStrategy: conditionalGrey });
    } else if (selectedMuting && ratios[2] > 0 && diluterCatalogEntry) {
      drafts.push({ main, parts: [
        makePart(mainEntry, "MAIN", ratios[0]),
        makePart(selectedMuting, "MUTING", ratios[1]),
        makePart(diluterCatalogEntry, "DILUTER", ratios[2]),
      ].filter((part) => part.percentage > 0), template: "V048_MAIN_MUTING_WITH_0_0", templateOrder: 0,
        acceptance: ["تم اختيار كود كاتم مطابق؛ المخفف يتبع قالب التشبع PROVISIONAL."], conditionalOnGreyStrategy: conditionalGrey });
    } else if (selectedMuting) {
      const percentages = normalizePercentages(ratios.slice(0, 2));
      drafts.push({ main, parts: [
        makePart(mainEntry, "MAIN", percentages[0] ?? 100),
        makePart(selectedMuting, "MUTING", percentages[1] ?? 0),
      ].filter((part) => part.percentage > 0), template: "V048_MAIN_MUTING_PROVISIONAL", templateOrder: 0,
        acceptance: ["تم اختيار كود كاتم مطابق؛ نسبته مشتقة من قالب V0.4.5."], conditionalOnGreyStrategy: conditionalGrey });
    } else {
      drafts.push({ main, parts: [makePart(mainEntry, "MAIN", 100)], template: "V045_MAIN_ONLY", templateOrder: 0,
        acceptance: ["لم يتوفر كود دعم مطابق؛ عُرض الكود الأساسي وحده دون اختراع انعكاس."],
        conditionalOnGreyStrategy: conditionalGrey });
    }
    if (main.rank === 1 && drafts.filter((draft) => draft.main.code === main.code).length < MAX_VARIANTS_PER_MAIN) {
      drafts.push({ main, parts: [makePart(mainEntry, "MAIN", 100)], template: "V048_MAIN_ONLY_ALTERNATIVE",
        templateOrder: 1, acceptance: ["بديل أحادي المكوّن للمقارنة؛ لا يضيف انعكاساً غير موجود."],
        conditionalOnGreyStrategy: conditionalGrey });
    }
  }
  return drafts.sort((left, right) => right.main.score - left.main.score ||
    left.main.rank - right.main.rank || left.templateOrder - right.templateOrder ||
    left.main.code.localeCompare(right.main.code, "en") ||
    left.parts.map((part) => part.entry.code).join("+").localeCompare(right.parts.map((part) => part.entry.code).join("+"), "en"))
    .slice(0, MAX_CANDIDATES);
}
function buildTonerDrafts(input: FormulaCandidateGeneratorInput): CandidateDraft[] {
  const diagnosis = diagnosisForRanking(input.diagnosis, input.targetProfile);
  const ranked = rankCatalogShadeCandidates(input.targetProfile, diagnosis, tonerEntries);
  const drafts: CandidateDraft[] = [];
  for (const main of ranked.slice(0, MAX_CANDIDATES)) {
    const entry = tonerEntries.find((candidate) => candidate.code === main.code);
    if (!entry) continue;
    drafts.push({ main, parts: [makePart(entry, "MAIN", 100)], template: "V048_TONER_MAIN_ONLY",
      templateOrder: 0, acceptance: ["كود من عائلة Toners الموجودة فعلياً في الكتالوج."], conditionalOnGreyStrategy: false });
    const v045Ratios = candidatePercentages(input.targetProfile.saturation);
    if (main.rank === 1 && LOW_SATURATION.has(input.targetProfile.saturation) && diluterCatalogEntry) {
      const dilutedRatios = normalizePercentages([v045Ratios[0], v045Ratios[2]]);
      drafts.push({ main, parts: [
        makePart(entry, "MAIN", dilutedRatios[0] ?? 100),
        makePart(diluterCatalogEntry, "DILUTER", dilutedRatios[1] ?? 0),
      ], template: "V048_TONER_0_0_DILUTION", templateOrder: 1,
        acceptance: ["التشبع منخفض؛ خيار تخفيف 0/0 مشتق من نسب V0.4.5 وموسوم PROVISIONAL."], conditionalOnGreyStrategy: false });
    }
  }
  return drafts.sort((left, right) => right.main.score - left.main.score ||
    left.main.rank - right.main.rank || left.templateOrder - right.templateOrder ||
    left.main.code.localeCompare(right.main.code, "en")).slice(0, MAX_CANDIDATES);
}
function toCandidates(input: FormulaCandidateGeneratorInput, drafts: readonly CandidateDraft[],
  extraEvidence: readonly EvidenceProvenance[], unresolvedNatural: boolean): RankedFormulaCandidate[] {
  const confidence = Math.min(input.diagnosis.confidence ?? 0.35, input.serviceDecision.confidence);
  return drafts.map((draft) => makeCandidate(input, draft.main, draft.parts, draft.template,
    draft.acceptance, draft.conditionalOnGreyStrategy, [
      policyEvidence(draft.template, "PROVISIONAL", confidence), ...extraEvidence,
    ], unresolvedNatural));
}
function result(
  input: FormulaCandidateGeneratorInput, status: CandidateGeneratorStatus,
  candidates: readonly RankedFormulaCandidate[], blockReasons: readonly string[],
  extraEvidence: readonly EvidenceProvenance[], requiredStage: string | null,
  conditionalTonerCodes: readonly string[],
  naturalRatioStatus: FormulaCandidateGeneratorZoneResult["naturalRatioStatus"],
  assumptions: readonly string[],
): FormulaCandidateGeneratorZoneResult {
  const confidence = Math.min(input.diagnosis.confidence ?? 0.35, input.serviceDecision.confidence);
  return {
    zoneId: input.diagnosis.zoneId, action: input.serviceDecision.action, role: input.serviceDecision.role, status, candidates,
    blockReasons, excludedFamilySummary: excludedSummary(input.targetProfile), conditionalTonerCodes,
    requiredStage, naturalRatioStatus,
    evidence: [...input.diagnosis.evidence, ...input.serviceDecision.evidence, ...extraEvidence],
    confidence, assumptions, developerVol: null, developerGrams: null,
    approvedForFormulaExecution: false, developerGramsConfirmed: null,
  };
}
function matchingTonerCodes(target: TargetProfile): string[] {
  return rankCatalogShadeCandidates(target,
    { currentLevel: target.targetLevel, hairHistory: "PREVIOUSLY_LIGHTENED" }, tonerEntries)
    .slice(0, 3).map((candidate) => candidate.code);
}
export function generateFormulaCandidatesShadow(input: FormulaCandidateGeneratorInput): FormulaCandidateGeneratorZoneResult {
  const { targetProfile, diagnosis, serviceDecision } = input;
  const confidence = Math.min(diagnosis.confidence ?? 0.35, serviceDecision.confidence);
  if (targetProfile.zoneId !== diagnosis.zoneId || serviceDecision.zoneId !== diagnosis.zoneId) {
    return result(input, "BLOCKED", [], ["ZONE_ID_MISMATCH"], [], null, [], "NOT_APPLICABLE",
      ["يجب أن يتطابق TargetProfile وتشخيص المنطقة وقرار Service Planner على zoneId واحد."]);
  }
  const greyRequired = (diagnosis.greyPercentage !== null && diagnosis.greyPercentage > 50) ||
    serviceDecision.blockers.includes("GREY_STRATEGY_REQUIRED");
  const greyStrategyUnprovided = greyRequired && input.greyStrategy === undefined;
  const disputedGreyEvidence = greyRequired ? [policyEvidence("NATURAL_GREY_COVERAGE_RATIO", "DISPUTED", confidence)] : [];
  const baseAssumptions = [
    "قوالب النسب معايرة داخلية PROVISIONAL وليست قاعدة Elgon رسمية أو نتيجة مقاسة.",
    "لا اختيار Developer ولا حساب غرامات ولا تنفيذ أو تصدير أو طباعة.",
  ];
  if (serviceDecision.action === "STRAND_TEST_FIRST" || serviceDecision.action === "CORRECTIVE_CONSULTATION") {
    return result(input, "CONSULTATION_REQUIRED", [], [...serviceDecision.blockers, serviceDecision.action],
      disputedGreyEvidence, null, [], greyRequired ? "DISPUTED" : "NOT_REQUIRED",
      [...baseAssumptions, serviceDecision.saferAlternative ?? "إعادة التشخيص قبل توليد مرشحين."]);
  }
  if (serviceDecision.action === "LIGHTEN_AND_TONE") {
    return result(input, "LIGHTENING_RESULT_REQUIRED", [], ["LIGHTENING_RESULT_REQUIRED"],
      [...disputedGreyEvidence, policyEvidence("TONER_FAMILY_CONDITIONAL_ON_ACHIEVED_LEVEL", "PROVISIONAL", confidence)],
      "تحقق مستوى التفتيح المحقق أولاً؛ لا خلطة نهائية قبل إعادة مطابقة التونر.",
      matchingTonerCodes(targetProfile), greyRequired ? "DISPUTED" : "NOT_REQUIRED",
      [...baseAssumptions, "عائلة التونر مشروطة بمستوى التفتيح المحقق وليست مرشحاً نهائياً."]);
  }
  if (greyStrategyUnprovided && ["DEPOSIT_ONLY", "DEEPEN_ROOT", "LOWLIGHT", "LIFT_AND_DEPOSIT"].includes(serviceDecision.action)) {
    return result(input, "BLOCKED", [], ["GREY_STRATEGY_REQUIRED"], disputedGreyEvidence, null, [], "DISPUTED",
      [...baseAssumptions, "يلزم اختيار FULL_COVERAGE أو GREY_BLENDING صراحة؛ لم يتم افتراض نسبة Natural."]);
  }
  const nonGreyBlockers = serviceDecision.blockers.filter((blocker) => blocker !== "GREY_STRATEGY_REQUIRED");
  if (nonGreyBlockers.length > 0 || serviceDecision.requiredConsultation) {
    return result(input, "BLOCKED", [], [
      ...nonGreyBlockers,
      ...(serviceDecision.requiredConsultation ? ["SERVICE_CONSULTATION_REQUIRED"] : []),
    ], disputedGreyEvidence, null, [], greyRequired ? "DISPUTED" : "NOT_REQUIRED",
    [...baseAssumptions, "توجد عوائق خدمة أو استشارة غير محلولة؛ لا يتم تجاوزها."]);
  }
  let drafts: CandidateDraft[] = [];
  const evidence = [...disputedGreyEvidence];
  if (serviceDecision.action === "TONE_ONLY") {
    drafts = buildTonerDrafts(input);
    evidence.push(policyEvidence("10_VOL_MULTI_STEP_SERVICE_POLICY", "DISPUTED", confidence));
  } else if (["DEPOSIT_ONLY", "DEEPEN_ROOT", "LOWLIGHT", "LIFT_AND_DEPOSIT"].includes(serviceDecision.action)) {
    drafts = buildDyeDrafts(input, greyRequired && input.greyStrategy !== undefined);
    if (serviceDecision.action === "LIFT_AND_DEPOSIT") {
      evidence.push(policyEvidence("LIFT_AND_DEPOSIT_REFLECTION_COMPENSATION", "PROVISIONAL", confidence));
    }
  } else {
    return result(input, "BLOCKED", [], ["SERVICE_ACTION_OUT_OF_SCOPE"], evidence, null, [],
      greyRequired ? "DISPUTED" : "NOT_APPLICABLE", [...baseAssumptions, "فعل الخدمة لا يملك بوابة توليد في V0.4.8."]);
  }
  if (drafts.length === 0) {
    return result(input, "BLOCKED", [], ["NO_CATALOG_REFLECTION_MATCH"], evidence, null, [],
      greyRequired ? "DISPUTED" : "NOT_APPLICABLE",
      [...baseAssumptions, "لا يوجد انعكاس مطابق في الأكواد الفعلية؛ لم يتم اختراع كود بديل."]);
  }
  const unresolvedNatural = greyRequired && input.greyStrategy !== undefined &&
    ["DEPOSIT_ONLY", "DEEPEN_ROOT", "LOWLIGHT", "LIFT_AND_DEPOSIT"].includes(serviceDecision.action);
  const candidates = toCandidates(input, drafts, evidence, unresolvedNatural);
  const allCodesValid = candidates.every((candidate) => candidate.components.every((component) => catalogCodes.has(component.code)));
  const allRatiosValid = candidates.every((candidate) =>
    candidate.components.reduce((sum, component) => sum + component.ratio, 0) === 100);
  if (!allCodesValid || !allRatiosValid) {
    return result(input, "BLOCKED", [], ["CATALOG_OR_RATIO_INVARIANT_FAILED"], evidence, null, [],
      greyRequired ? "DISPUTED" : "NOT_APPLICABLE",
      [...baseAssumptions, "حُجبت المخرجات لعدم تحقق عضوية الكتالوج أو مجموع النسب 100."]);
  }
  return result(input, unresolvedNatural ? "GENERATED_INCOMPLETE_FAMILY" : "GENERATED", candidates, [], evidence, null, [],
    greyRequired ? "DISPUTED" : "NOT_APPLICABLE", [
      ...baseAssumptions, "المرشحون للمراجعة والاستشارة فقط؛ ليست تعليمات تطبيق.",
      ...(serviceDecision.action === "LIFT_AND_DEPOSIT" ? ["تعويض الانعكاس PROVISIONAL ويحتاج تحققاً مهنياً."] : []),
      ...(unresolvedNatural ? ["المعروض عائلة لون مشروطة وغير مكتملة؛ مكوّن Natural ونسبته لم يُحسما، لذلك التغطية الكاملة غير مؤكدة ولا يمثل الترتيب خلطة نهائية."] : []),
    ]);
}
export function generateFormulaCandidatesForZonesShadow(
  inputs: readonly FormulaCandidateGeneratorInput[],
): FormulaCandidateGeneratorResult {
  return { zones: inputs.map(generateFormulaCandidatesShadow), approvedForFormulaExecution: false, developerGramsConfirmed: null };
}
