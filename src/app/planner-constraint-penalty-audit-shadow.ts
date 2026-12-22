import { performance } from "node:perf_hooks";
import {
  DIAGNOSIS_SCENARIOS,
} from "./mixing-calibration-benchmark-shadow.js";
import {
  planDiagnosisMixShadow,
  decideDiagnosisMixComponentLimit,
  filterNaturalShareCandidates,
  naturalComponentMinimumShare,
  type DiagnosisMixPlan,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "./diagnosis-mix-planner-shadow.js";
import { GOLDEN_SALON_SYNTHETIC_CASES } from "./golden-salon-case-registry-shadow.js";
import {
  buildNumericShadeCards,
  solveNumericMix,
  validateNumericMixTarget,
  evaluateNumericMixCandidate,
  type NumericMixCandidate,
  type NumericMixTarget,
  type NumericShadeCard,
} from "../domain/formula/numeric-mix-solver.js";

const PENALTY_TOLERANCE = 0.000001;
const EXPLANATION_SHARE = 0.8;

export type PlannerConstraintId =
  | "maxComponentLevelDistance"
  | "allowedShadeCodes"
  | "forbiddenShadeCodes";

export type PlannerPenaltyClassification =
  | "no_penalty"
  | "small_penalty"
  | "material_penalty"
  | "large_penalty"
  | "audit_gap"
  | "assessment"
  | "blocked";

export interface PlannerConstraintInventoryEntry {
  id: string;
  kind: "code_eligibility" | "composition" | "preflight_gate" | "solver_model";
  rule: string;
  defaultOrValue: string;
  treatment: string;
}

export interface PlannerPenaltyCandidate {
  score: number;
  components: readonly { code: string; grams: number }[];
  componentCount: number;
}

export interface PlannerExcludedCode {
  code: string;
  level: number | null;
  targetLevel: number;
  currentLevel: number | null;
  reflection: NumericShadeCard["reflection"];
  primaryReflection: NumericShadeCard["primaryReflection"];
  secondaryReflection: NumericShadeCard["secondaryReflection"];
  reasons: readonly string[];
}

export interface PlannerConstraintRelaxation {
  constraintId: PlannerConstraintId;
  relaxedScore: number | null;
  gain: number | null;
  candidate: PlannerPenaltyCandidate | null;
  explainsAllPenalty: boolean;
  explainsMostPenalty: boolean;
  auditGapReason: string | null;
}

export interface PlannerConstraintPenaltyItem {
  key: string;
  source: "calibration_benchmark_diagnosis" | "golden_registry_synthetic";
  id: string;
  scenarioId: string | null;
  caseId: string | null;
  zoneId: string;
  sourceClassification: string;
  plannerStatus: "solver-ready" | "assessment" | "blocked";
  plannerReason: string | null;
  gateDecisionReason: string | null;
  selectedLimit: 2 | 3 | null;
  plannerLimit2Score: number | null;
  plannerLimit3Score: number | null;
  plannerLimit3Candidate: PlannerPenaltyCandidate | null;
  unconstrainedLimit3Score: number | null;
  unconstrainedLimit3Candidate: PlannerPenaltyCandidate | null;
  totalPenalty: number | null;
  classification: PlannerPenaltyClassification;
  auditGapReason: string | null;
  excludedCodes: readonly PlannerExcludedCode[];
  constraintRelaxations: readonly PlannerConstraintRelaxation[];
  currentLevel: number | null;
  targetLevel: number;
  totalGrams: number;
  naturalComponentMinimumShare: number;
}

export interface PlannerConstraintPenaltySummary {
  total: number;
  bySource: {
    calibrationBenchmarkDiagnosis: number;
    goldenRegistrySynthetic: number;
  };
  plannerStatus: {
    solverReady: number;
    assessment: number;
    blocked: number;
  };
  classifications: Record<PlannerPenaltyClassification, number>;
  maximumPenalty: number | null;
  medianPenalty: number | null;
  materialAndLargeCount: number;
  solverInputCount: number;
  uniqueSolverInputCount: number;
  solverCalls: number;
  solverCacheHits: number;
  planCacheHits: number;
  solverSearchGapCount: number;
  elapsedMs: number;
  constraintRelaxationTotals: Record<PlannerConstraintId, {
    itemCount: number;
    totalGain: number;
    maximumGain: number | null;
    explainsAllPenaltyAlone: number;
    explainsMostPenaltyAlone: number;
  }>;
  multipleConstraintsRequired: number;
  duplicateKeys: string[];
}

export interface PlannerAshBeigeAudit {
  classification: "no_gap" | "solver_search_gap" | "audit_gap";
  rootCauseClassification: "not_applicable" | "audit_gap";
  caseId: string;
  zoneId: string;
  source: "synthetic";
  currentShadeCode: string;
  currentLevel: number | null;
  targetLevel: number;
  targetReflection: DiagnosisMixTarget["reflection"];
  targetReflectionIntensity: number;
  greyPercentage: number | null;
  greyCoverageStrategy: string | null;
  totalGrams: number;
  explicitTargetMinimumNaturalShare: number | null;
  plannerMinimumNaturalShare: number;
  plannerLimit2Score: number | null;
  plannerLimit3Score: number | null;
  plannerLimit3Candidate: PlannerPenaltyCandidate | null;
  unconstrainedLimit3Score: number | null;
  unconstrainedLimit3Candidate: PlannerPenaltyCandidate | null;
  seededMix: readonly { code: string; grams: number }[];
  seededMixScore: number | null;
  solverReturnedCandidateScore: number | null;
  seededMixOutperformsSolverReturnedCandidate: boolean;
  scoreAdvantageOverSolverCandidate: number | null;
  seededMixEligibleUnderPlanner: boolean;
  seededMixIsBestUnconstrainedCandidate: boolean;
  betterUnconstrainedCandidateExists: boolean;
  codeEligibility: readonly {
    code: string;
    level: number | null;
    distanceFromTarget: number | null;
    allowedByPlanner: boolean;
    excludedByPlanner: boolean;
    reasons: readonly string[];
  }[];
  naturalShareForSeededMix: number;
  minimumNaturalShareSatisfied: boolean;
  constraintRelaxations: readonly PlannerConstraintRelaxation[];
  auditGapReason: string | null;
}

export interface PlannerConstraintPenaltyAudit {
  thresholdDefinitions: {
    noPenaltyAtOrBelow: number;
    smallPenaltyAbove: number;
    materialPenaltyAtOrAbove: number;
    largePenaltyAtOrAbove: number;
    largePenaltyBelow: number;
    negativePenaltyTolerance: number;
    singleConstraintExplainsMostShare: number;
  };
  constraintInventory: readonly PlannerConstraintInventoryEntry[];
  preflightRules: readonly string[];
  items: readonly PlannerConstraintPenaltyItem[];
  materialPenalties: readonly PlannerConstraintPenaltyItem[];
  largePenalties: readonly PlannerConstraintPenaltyItem[];
  assessments: readonly { key: string; id: string; source: string; reason: string | null }[];
  ashBeige: PlannerAshBeigeAudit;
  summary: PlannerConstraintPenaltySummary;
  approvedForFormulaExecution: false;
}

interface AuditInput {
  key: string;
  source: PlannerConstraintPenaltyItem["source"];
  id: string;
  scenarioId: string | null;
  caseId: string | null;
  zoneId: string;
  sourceClassification: string;
  zone: DiagnosisMixZoneInput;
  target: DiagnosisMixTarget;
}

interface SolverRun {
  candidates: NumericMixCandidate[];
  score: number | null;
  invalidReason: string | null;
}

interface MutableCounters {
  solverCalls: number;
  solverCacheHits: number;
  planCacheHits: number;
}

function round(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function candidateSnapshot(candidate: NumericMixCandidate | undefined): PlannerPenaltyCandidate | null {
  if (candidate === undefined) return null;
  return {
    score: candidate.score,
    components: candidate.components.map((component) => ({
      code: component.shadeCode,
      grams: component.grams,
    })),
    componentCount: candidate.components.length,
  };
}

function internalZoneId(zoneId: string, index: number): DiagnosisMixZoneInput["zoneId"] {
  if (zoneId === "roots" || zoneId === "midLengths" || zoneId === "ends") return zoneId;
  const ids: readonly DiagnosisMixZoneInput["zoneId"][] = ["roots", "midLengths", "ends"];
  return ids[index % ids.length] ?? "roots";
}

function buildInputs(): AuditInput[] {
  const inputs: AuditInput[] = [];
  for (const scenario of DIAGNOSIS_SCENARIOS) {
    inputs.push({
      key: "benchmark:" + scenario.id,
      source: "calibration_benchmark_diagnosis",
      id: scenario.id,
      scenarioId: scenario.id,
      caseId: null,
      zoneId: scenario.zone.zoneId,
      sourceClassification: scenario.expectedStatus + "; expectedReason=" + (scenario.expectedReason ?? "none"),
      zone: scenario.zone,
      target: scenario.target,
    });
  }
  for (const item of GOLDEN_SALON_SYNTHETIC_CASES) {
    for (let index = 0; index < item.zones.length; index += 1) {
      const zone = item.zones[index];
      if (zone === undefined) continue;
      inputs.push({
        key: "golden:" + item.caseId + ":" + zone.zoneId,
        source: "golden_registry_synthetic",
        id: item.caseId + "/" + zone.zoneId,
        scenarioId: null,
        caseId: item.caseId,
        zoneId: zone.zoneId,
        sourceClassification: item.title,
        zone: {
          ...zone.diagnosis.zone,
          zoneId: internalZoneId(zone.zoneId, index),
        },
        target: {
          ...zone.diagnosis.target,
          totalGrams: zone.totalGrams,
        },
      });
    }
  }
  return inputs;
}

function makeSolverTarget(
  target: DiagnosisMixTarget,
  maxComponents: 2 | 3,
  minimumNaturalShare: number,
  relaxedConstraint?: PlannerConstraintId | "all",
): NumericMixTarget {
  const copy = { ...target, maxComponents, minNaturalComponentShare: minimumNaturalShare };
  delete copy.legacyTargetReflection;
  if (relaxedConstraint === "maxComponentLevelDistance" || relaxedConstraint === "all") {
    copy.maxComponentLevelDistance = 12;
  }
  if (relaxedConstraint === "allowedShadeCodes" || relaxedConstraint === "all") {
    delete copy.allowedShadeCodes;
  }
  if (relaxedConstraint === "forbiddenShadeCodes" || relaxedConstraint === "all") {
    delete copy.forbiddenShadeCodes;
  }
  return copy;
}

function solverInputKey(target: DiagnosisMixTarget, maxComponents: 2 | 3, minimumNaturalShare: number): string {
  const solverTarget = makeSolverTarget(target, maxComponents, minimumNaturalShare);
  return JSON.stringify({
    targetLevel: solverTarget.targetLevel,
    reflection: Object.entries(solverTarget.reflection).sort(([left], [right]) => left.localeCompare(right)),
    reflectionIntensity: solverTarget.reflectionIntensity,
    totalGrams: solverTarget.totalGrams,
    maxComponents,
    maxComponentLevelDistance: solverTarget.maxComponentLevelDistance ?? 2,
    allowedShadeCodes: solverTarget.allowedShadeCodes === undefined ? null : [...solverTarget.allowedShadeCodes].sort(),
    forbiddenShadeCodes: solverTarget.forbiddenShadeCodes === undefined ? [] : [...solverTarget.forbiddenShadeCodes].sort(),
    minimumNaturalShare,
  });
}

function planInputKey(zone: DiagnosisMixZoneInput, target: DiagnosisMixTarget): string {
  return JSON.stringify({ zone: { ...zone, zoneId: "" }, target });
}

function makeConstraintInventory(): PlannerConstraintInventoryEntry[] {
  return [
    {
      id: "maxComponentLevelDistance",
      kind: "code_eligibility",
      rule: "يُقبل الكود المعروف رقمياً فقط إذا كان abs(card.level - target.targetLevel) <= target.maxComponentLevelDistance.",
      defaultOrValue: "القيمة الافتراضية 2 مستويات إذا لم يحدد target.maxComponentLevelDistance قيمة أخرى.",
      treatment: "قيد أهلية أكواد؛ يخفف وحده إلى 12 لإدخال كل مستويات الأكواد الرقمية المعروفة ضمن نطاق الهدف.",
    },
    {
      id: "allowedShadeCodes",
      kind: "code_eligibility",
      rule: "إذا حُددت allowedShadeCodes فلا يدخل solver إلا الكود الموجود في القائمة.",
      defaultOrValue: "غير محدد في مصادر التدقيق الحالية؛ null/undefined يعني عدم وجود allowlist.",
      treatment: "قيد أهلية أكواد؛ يُحذف وحده في المقارنة المضادة عند كونه فعالاً.",
    },
    {
      id: "forbiddenShadeCodes",
      kind: "code_eligibility",
      rule: "يُستبعد كل كود موجود في forbiddenShadeCodes.",
      defaultOrValue: "قائمة فارغة في مصادر التدقيق الحالية.",
      treatment: "قيد أهلية أكواد؛ تُحذف وحدها في المقارنة المضادة عند وجود عناصر.",
    },
    {
      id: "naturalComponentMinimumShare",
      kind: "composition",
      rule: "بعد solver يحتفظ planner بالمرشحين الذين يحققون نسبة مكون Natural مخصص لا تقل عن الحد المحسوب من الشيب والاستراتيجية.",
      defaultOrValue: "grey<=40: 25% عند FULL_COVERAGE أو stubbornGrey=true، وإلا 0%; grey<=70: 50% عند FULL_COVERAGE وإلا 25%; grey>70: 50%; لا شيب أو لا استراتيجية: 0%.",
      treatment: "قيد تركيب يجب إبقاؤه في جميع المقارنات؛ ليس قيد أهلية كود منفرداً.",
    },
    {
      id: "knownNumericCatalogCards",
      kind: "solver_model",
      rule: "solver يقبل فقط cards ذات knowledge=known وlevel/reflection/reflectionIntensity غير null.",
      defaultOrValue: "يُبنى من shade entries في كتالوج Moda & Styling وقاموس reflection ومستويات الدعم.",
      treatment: "قيد نموذج solver/بيانات الكتالوج، وليس قيداً إضافياً يفرضه Diagnosis Planner؛ يبقى ثابتاً ولا يُخفف.",
    },
    {
      id: "numericTargetAndComposition",
      kind: "composition",
      rule: "يبقى targetLevel وreflection وreflectionIntensity وtotalGrams كما هي، مع خطوة 0.5g وحد maxComponents=3.",
      defaultOrValue: "كل عنصر يحتفظ بهدفه وكمية الغرامات نفسها؛ لا تغيير في أوزان score أو solver.",
      treatment: "قيود هدف/تركيب يجب إبقاؤها؛ لا تدخل في قائمة تخفيف أهلية الأكواد.",
    },
  ];
}

function makePreflightRules(): string[] {
  return [
    "لا solver عند تعذر currentLevel أو عدم كونه عدداً صحيحاً ضمن 1..12، أو غياب hairHistory.",
    "targetLevel=12 يتطلب assessment؛ الخدمة المحددة يجب أن تكون DYE.",
    "الرفع من PREVIOUSLY_COLORED أو PREVIOUSLY_LIGHTENED يتطلب assessment؛ الرفع الطبيعي الأقصى 3 مستويات؛ هبوط PREVIOUSLY_LIGHTENED الأقصى مستويان.",
    "greyPercentage يجب أن يكون رقماً صالحاً ضمن 0..100؛ أي شيب أكبر من صفر يتطلب greyCoverageStrategy.",
    "hairCondition مطلوب؛ ELASTIC_OR_BREAKING يتطلب assessment، وCLEARLY_DAMAGED مع lift يتطلب assessment؛ porosity UNKNOWN يتطلب assessment.",
    "الشيب مع porosity غير NORMAL وهدف يتضمن red أو copper يتطلب assessment بسبب GREY_POROSITY_INTERACTION_UNDEFINED.",
    "movement lift/deposit/same-level tone shift مشتق من targetLevel-currentLevel ويستخدم في بوابات التقييم؛ لا يفرض عائلة كود أو انعكاساً مسموحاً بذاته.",
  ];
}

function classifyPenalty(penalty: number | null, gapReason: string | null): PlannerPenaltyClassification {
  if (gapReason !== null || penalty === null) return "audit_gap";
  if (penalty <= PENALTY_TOLERANCE) return "no_penalty";
  if (penalty < 0.01) return "small_penalty";
  if (penalty < 0.1) return "material_penalty";
  return "large_penalty";
}

function codeExclusionReasons(
  code: string,
  target: DiagnosisMixTarget,
  cards: ReadonlyMap<string, NumericShadeCard>,
): string[] {
  const card = cards.get(code);
  if (card === undefined) return ["لا توجد بطاقة رقمية لهذا الكود في مجموعة solver المعروفة."];
  const reasons: string[] = [];
  const distance = target.maxComponentLevelDistance ?? 2;
  if (card.level === null || Math.abs(card.level - target.targetLevel) > distance) {
    reasons.push("maxComponentLevelDistance: مستوى الكود " + String(card.level) +
      " يبعد عن الهدف " + target.targetLevel + " بأكثر من " + distance + " مستوى.");
  }
  if (target.allowedShadeCodes !== undefined && !target.allowedShadeCodes.includes(code)) {
    reasons.push("allowedShadeCodes: الكود غير موجود في قائمة الأكواد المسموحة.");
  }
  if ((target.forbiddenShadeCodes ?? []).includes(code)) {
    reasons.push("forbiddenShadeCodes: الكود موجود في قائمة الأكواد الممنوعة.");
  }
  return reasons;
}

function excludedCodesForCandidate(
  candidate: NumericMixCandidate | undefined,
  target: DiagnosisMixTarget,
  currentLevel: number | null,
  cards: ReadonlyMap<string, NumericShadeCard>,
): PlannerExcludedCode[] {
  if (candidate === undefined) return [];
  return candidate.components.flatMap((component) => {
    const card = cards.get(component.shadeCode);
    const reasons = codeExclusionReasons(component.shadeCode, target, cards);
    return reasons.length === 0 ? [] : [{
      code: component.shadeCode,
      level: card?.level ?? null,
      targetLevel: target.targetLevel,
      currentLevel,
      reflection: card?.reflection ?? null,
      primaryReflection: card?.primaryReflection ?? null,
      secondaryReflection: card?.secondaryReflection ?? null,
      reasons,
    }];
  });
}

function activeCodeConstraints(target: DiagnosisMixTarget): PlannerConstraintId[] {
  const active: PlannerConstraintId[] = ["maxComponentLevelDistance"];
  if (target.allowedShadeCodes !== undefined) active.push("allowedShadeCodes");
  if ((target.forbiddenShadeCodes ?? []).length > 0) active.push("forbiddenShadeCodes");
  return active;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 0
    ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
    : sorted[middle] ?? 0;
  return round(value);
}

export function evaluatePlannerConstraintPenaltyAudit(): PlannerConstraintPenaltyAudit {
  const started = performance.now();
  const cards = buildNumericShadeCards();
  const cardMap = new Map(cards.map((card) => [card.code, card]));
  const planCache = new Map<string, DiagnosisMixPlan>();
  const solverCache = new Map<string, SolverRun>();
  const solverInputKeys = new Set<string>();
  const counters: MutableCounters = { solverCalls: 0, solverCacheHits: 0, planCacheHits: 0 };
  const inputs = buildInputs();
  const intermediate: Array<{
    input: AuditInput;
    plan: DiagnosisMixPlan;
    minimumNaturalShare: number;
    plannerStatus: PlannerConstraintPenaltyItem["plannerStatus"];
    baselineLimit3: NumericMixCandidate | undefined;
    unconstrained: SolverRun | null;
    penalty: number | null;
    classification: PlannerPenaltyClassification;
    gapReason: string | null;
    relaxations: PlannerConstraintRelaxation[];
  }> = [];

  const runSolver = (
    input: AuditInput,
    maxComponents: 2 | 3,
    minimumNaturalShare: number,
    relaxation?: PlannerConstraintId | "all",
  ): SolverRun => {
    const solverTarget = makeSolverTarget(input.target, maxComponents, minimumNaturalShare, relaxation);
    const keyTarget: DiagnosisMixTarget = { ...input.target };
    if (solverTarget.allowedShadeCodes === undefined) delete keyTarget.allowedShadeCodes;
    else keyTarget.allowedShadeCodes = solverTarget.allowedShadeCodes;
    if (solverTarget.forbiddenShadeCodes === undefined) delete keyTarget.forbiddenShadeCodes;
    else keyTarget.forbiddenShadeCodes = solverTarget.forbiddenShadeCodes;
    if (solverTarget.maxComponentLevelDistance === undefined) delete keyTarget.maxComponentLevelDistance;
    else keyTarget.maxComponentLevelDistance = solverTarget.maxComponentLevelDistance;
    const key = solverInputKey(keyTarget, maxComponents, minimumNaturalShare);
    const cached = solverCache.get(key);
    if (cached !== undefined) {
      counters.solverCacheHits += 1;
      return cached;
    }
    solverInputKeys.add(key);
    counters.solverCalls += 1;
    const solved = solveNumericMix(cards, solverTarget);
    const candidates = filterNaturalShareCandidates(
      solved.candidates, cards, solverTarget.totalGrams, minimumNaturalShare,
    );
    const result: SolverRun = {
      candidates,
      score: candidates[0]?.score ?? null,
      invalidReason: solved.invalidReason ?? null,
    };
    solverCache.set(key, result);
    return result;
  };

  for (const input of inputs) {
    const cacheKey = planInputKey(input.zone, input.target);
    let plan = planCache.get(cacheKey);
    if (plan === undefined) {
      plan = planDiagnosisMixShadow(input.zone, input.target, cards);
      planCache.set(cacheKey, plan);
      const gateCalled = plan.threeComponentGate?.decisionReason !== "solver_not_called";
      if (gateCalled) {
        counters.solverCalls += 2;
        solverInputKeys.add(solverInputKey(input.target, 2, naturalComponentMinimumShare(input.zone)));
        solverInputKeys.add(solverInputKey(input.target, 3, naturalComponentMinimumShare(input.zone)));
      }
    } else {
      counters.planCacheHits += 1;
    }
    const minimumNaturalShare = plan.solverConstraints.naturalComponentMinimumShare;
    const plannerStatus: PlannerConstraintPenaltyItem["plannerStatus"] =
      plan.status === "ready-shadow" ? "solver-ready" :
        plan.status === "blocked" ? "blocked" : "assessment";
    const baselineLimit3 = plannerStatus === "solver-ready" && plan.threeComponentGate?.selectedLimit === 3
      ? plan.candidates[0]
      : undefined;
    if (plannerStatus !== "solver-ready") {
      intermediate.push({
        input, plan, minimumNaturalShare, plannerStatus, baselineLimit3,
        unconstrained: null, penalty: null, classification: plannerStatus,
        gapReason: null, relaxations: [],
      });
      continue;
    }

    const unconstrained = runSolver(input, 3, minimumNaturalShare, "all");
    const plannerScore = plan.threeComponentGate?.limit3Score ?? null;
    let gapReason: string | null = null;
    let penalty: number | null = null;
    if (plannerScore === null || unconstrained.score === null) {
      gapReason = "تعذر الحصول على plannerLimit3Score أو unconstrainedLimit3Score على الهدف نفسه.";
    } else {
      const rawPenalty = plannerScore - unconstrained.score;
      if (rawPenalty < -PENALTY_TOLERANCE) {
        gapReason = "المقارنة المضادة أسوأ من خط الأساس رغم إزالة قيود أهلية الأكواد؛ penalty=" + round(rawPenalty);
      } else {
        penalty = round(Math.max(0, rawPenalty));
      }
    }
    const classification = classifyPenalty(penalty, gapReason);
    const requiresRelaxations = classification === "material_penalty" ||
      classification === "large_penalty" ||
      (input.caseId === "synthetic-ash-beige-natural-share" && input.zoneId === "roots");
    const relaxations: PlannerConstraintRelaxation[] = [];
    if (requiresRelaxations) {
      for (const constraintId of activeCodeConstraints(input.target)) {
        const relaxed = runSolver(input, 3, minimumNaturalShare, constraintId);
        const gain = plannerScore === null || relaxed.score === null ? null : round(plannerScore - relaxed.score);
        const invalidGain = gain !== null && gain < -PENALTY_TOLERANCE;
        const validGain = gain === null || invalidGain ? null : Math.max(0, gain);
        const explainsAllPenalty = penalty !== null && penalty > PENALTY_TOLERANCE &&
          validGain !== null && validGain + PENALTY_TOLERANCE >= penalty;
        const explainsMostPenalty = penalty !== null && penalty > PENALTY_TOLERANCE &&
          validGain !== null && validGain + PENALTY_TOLERANCE >= penalty * EXPLANATION_SHARE;
        relaxations.push({
          constraintId,
          relaxedScore: relaxed.score,
          gain: validGain === null ? null : round(validGain),
          candidate: candidateSnapshot(relaxed.candidates[0]),
          explainsAllPenalty,
          explainsMostPenalty,
          auditGapReason: invalidGain
            ? "تخفيف القيد وحده رفع score بدلاً من خفضه؛ المقارنة غير رتيبة."
            : gain === null ? "تعذر حساب مكسب تخفيف القيد بسبب غياب score." : null,
        });
        if (invalidGain && gapReason === null) {
          gapReason = "مقارنة تخفيف القيد " + constraintId + " غير رتيبة.";
        }
      }
    }
    intermediate.push({
      input, plan, minimumNaturalShare, plannerStatus, baselineLimit3,
      unconstrained, penalty, classification: gapReason === null ? classification : "audit_gap",
      gapReason, relaxations,
    });
  }

  const items: PlannerConstraintPenaltyItem[] = intermediate.map((entry) => {
    const plannerScore = entry.plan.threeComponentGate?.limit3Score ?? null;
    const needsPlannerCandidate = entry.classification === "material_penalty" ||
      entry.classification === "large_penalty" ||
      (entry.input.caseId === "synthetic-ash-beige-natural-share" && entry.input.zoneId === "roots");
    const plannerCandidate = entry.baselineLimit3 ?? (needsPlannerCandidate
      ? runSolver(entry.input, 3, entry.minimumNaturalShare).candidates[0]
      : undefined);
    const unconstrainedCandidate = entry.unconstrained?.candidates[0];
    const excludedCodes = entry.classification === "material_penalty" ||
      entry.classification === "large_penalty"
      ? excludedCodesForCandidate(unconstrainedCandidate, entry.input.target, entry.plan.currentLevel, cardMap)
      : [];
    return {
      key: entry.input.key,
      source: entry.input.source,
      id: entry.input.id,
      scenarioId: entry.input.scenarioId,
      caseId: entry.input.caseId,
      zoneId: entry.input.zoneId,
      sourceClassification: entry.input.sourceClassification,
      plannerStatus: entry.plannerStatus,
      plannerReason: entry.plan.reasonCode,
      gateDecisionReason: entry.plan.threeComponentGate?.decisionReason ?? null,
      selectedLimit: entry.plan.threeComponentGate?.selectedLimit ?? null,
      plannerLimit2Score: entry.plan.threeComponentGate?.limit2Score ?? null,
      plannerLimit3Score: plannerScore,
      plannerLimit3Candidate: candidateSnapshot(plannerCandidate),
      unconstrainedLimit3Score: entry.unconstrained?.score ?? null,
      unconstrainedLimit3Candidate: candidateSnapshot(unconstrainedCandidate),
      totalPenalty: entry.penalty,
      classification: entry.classification,
      auditGapReason: entry.gapReason,
      excludedCodes,
      constraintRelaxations: entry.relaxations,
      currentLevel: entry.plan.currentLevel,
      targetLevel: entry.input.target.targetLevel,
      totalGrams: entry.input.target.totalGrams,
      naturalComponentMinimumShare: entry.minimumNaturalShare,
    };
  });

  const ashItem = items.find((item) =>
    item.caseId === "synthetic-ash-beige-natural-share" && item.zoneId === "roots");
  const ashInput = inputs.find((item) =>
    item.caseId === "synthetic-ash-beige-natural-share" && item.zoneId === "roots");
  if (ashItem === undefined || ashInput === undefined) {
    throw new Error("Required synthetic Ash-Beige roots item is missing.");
  }
  const ashIntermediate = intermediate.find((entry) => entry.input.key === ashItem.key);
  if (ashIntermediate === undefined) throw new Error("Ash-Beige planner input was not evaluated.");
  const seededMix = [
    { code: "6/00", grams: 5 },
    { code: "5/11", grams: 10 },
    { code: "8/27", grams: 5 },
  ] as const;
  const seededComponents = seededMix.map((component) => ({
    shadeCode: component.code,
    grams: component.grams,
  }));
  const ashSolverTarget = makeSolverTarget(ashInput.target, 3, ashIntermediate.minimumNaturalShare);
  const validated = validateNumericMixTarget(ashSolverTarget);
  let seededMixScore: number | null = null;
  let seededMixEligibleUnderPlanner = true;
  let seededCandidateIsBest = false;
  let betterCandidateExists = false;
  let solverReturnedCandidateScore: number | null = null;
  let seededMixOutperformsSolverReturnedCandidate = false;
  let scoreAdvantageOverSolverCandidate: number | null = null;
  let seededAuditGap: string | null = null;
  if (validated.valid) {
    const evaluated = evaluateNumericMixCandidate(
      seededComponents,
      cardMap,
      validated.target,
    );
    seededMixScore = evaluated.score;
    const reasons = seededMix.flatMap((component) =>
      codeExclusionReasons(component.code, ashInput.target, cardMap));
    seededMixEligibleUnderPlanner = reasons.length === 0;
    const seededNaturalGrams = seededMix.reduce((sum, component) => {
      const reflection = cardMap.get(component.code)?.reflection;
      const dedicatedNatural = reflection !== null && reflection !== undefined &&
        reflection.natural === 1 &&
        Object.entries(reflection).every(([axis, value]) => axis === "natural" || value === 0);
      return sum + (dedicatedNatural ? component.grams : 0);
    }, 0);
    const seededNaturalShare = seededNaturalGrams / ashInput.target.totalGrams;
    const minimumNaturalShare = ashIntermediate.minimumNaturalShare;
    if (seededNaturalShare + 1e-12 < minimumNaturalShare) seededMixEligibleUnderPlanner = false;
    const best = ashItem.unconstrainedLimit3Candidate;
    if (best !== null) {
      solverReturnedCandidateScore = best.score;
      seededCandidateIsBest = Math.abs(best.score - evaluated.score) <= PENALTY_TOLERANCE &&
        best.components.length === seededMix.length &&
        best.components.every((part) => seededMix.some((seed) =>
          seed.code === part.code && Math.abs(seed.grams - part.grams) <= PENALTY_TOLERANCE));
      betterCandidateExists = best.score + PENALTY_TOLERANCE < evaluated.score;
      seededMixOutperformsSolverReturnedCandidate = evaluated.score + PENALTY_TOLERANCE < best.score;
      scoreAdvantageOverSolverCandidate = round(best.score - evaluated.score);
      if (seededMixOutperformsSolverReturnedCandidate) {
        seededAuditGap = "المرشح البذري مؤهل تحت قيود planner ودرجته " + evaluated.score.toFixed(6) +
          " أقل من score أفضل مرشح أعاده solver (" + best.score.toFixed(6) + ")؛ لم يُرجع solver هذا المرشح الأفضل حسابياً، لذلك لا يمكن اعتماد المرشح المعاد بوصفه optimum غير مقيد أو الجزم بالأمثلية دون تغيير solver.";
      }
    } else {
      seededAuditGap = "لم يُرجع solver مرشحاً غير مقيد قابلاً للمقارنة.";
    }
  } else {
    seededAuditGap = "تعذر التحقق من هدف Ash-Beige في validateNumericMixTarget: " + validated.reason;
    seededMixEligibleUnderPlanner = false;
  }
  const codeEligibility = ["5/11", "8/27"].map((code) => {
    const card = cardMap.get(code);
    const reasons = codeExclusionReasons(code, ashInput.target, cardMap);
    return {
      code,
      level: card?.level ?? null,
      distanceFromTarget: card?.level === null || card === undefined
        ? null : Math.abs(card.level - ashInput.target.targetLevel),
      allowedByPlanner: reasons.length === 0,
      excludedByPlanner: reasons.length > 0,
      reasons,
    };
  });
  const seededNaturalGrams = seededMix.reduce((sum, component) => {
    const reflection = cardMap.get(component.code)?.reflection;
    const dedicatedNatural = reflection !== null && reflection !== undefined &&
      reflection.natural === 1 &&
      Object.entries(reflection).every(([axis, value]) => axis === "natural" || value === 0);
    return sum + (dedicatedNatural ? component.grams : 0);
  }, 0);
  const ashBeige: PlannerAshBeigeAudit = {
    classification: seededMixOutperformsSolverReturnedCandidate && seededMixEligibleUnderPlanner
      ? "solver_search_gap"
      : seededAuditGap === null ? "no_gap" : "audit_gap",
    rootCauseClassification: seededMixOutperformsSolverReturnedCandidate && seededMixEligibleUnderPlanner
      ? "audit_gap"
      : seededAuditGap === null ? "not_applicable" : "audit_gap",
    caseId: ashItem.caseId ?? "synthetic-ash-beige-natural-share",
    zoneId: ashItem.zoneId,
    source: "synthetic",
    currentShadeCode: ashInput.zone.currentShadeCode,
    currentLevel: ashItem.currentLevel,
    targetLevel: ashInput.target.targetLevel,
    targetReflection: ashInput.target.reflection,
    targetReflectionIntensity: ashInput.target.reflectionIntensity,
    greyPercentage: ashInput.zone.greyPercentage,
    greyCoverageStrategy: ashInput.zone.greyCoverageStrategy ?? null,
    totalGrams: ashInput.target.totalGrams,
    explicitTargetMinimumNaturalShare: ashInput.target.minNaturalComponentShare ?? null,
    plannerMinimumNaturalShare: ashItem.naturalComponentMinimumShare,
    plannerLimit2Score: ashItem.plannerLimit2Score,
    plannerLimit3Score: ashItem.plannerLimit3Score,
    plannerLimit3Candidate: ashItem.plannerLimit3Candidate,
    unconstrainedLimit3Score: ashItem.unconstrainedLimit3Score,
    unconstrainedLimit3Candidate: ashItem.unconstrainedLimit3Candidate,
    seededMix,
    seededMixScore,
    solverReturnedCandidateScore,
    seededMixOutperformsSolverReturnedCandidate,
    scoreAdvantageOverSolverCandidate,
    seededMixEligibleUnderPlanner,
    seededMixIsBestUnconstrainedCandidate: seededCandidateIsBest,
    betterUnconstrainedCandidateExists: betterCandidateExists,
    codeEligibility,
    naturalShareForSeededMix: round(seededNaturalGrams / ashInput.target.totalGrams),
    minimumNaturalShareSatisfied: seededNaturalGrams / ashInput.target.totalGrams + 1e-12 >= ashItem.naturalComponentMinimumShare,
    constraintRelaxations: ashItem.constraintRelaxations,
    auditGapReason: seededAuditGap,
  };

  const classifications: Record<PlannerPenaltyClassification, number> = {
    no_penalty: 0, small_penalty: 0, material_penalty: 0, large_penalty: 0,
    audit_gap: 0, assessment: 0, blocked: 0,
  };
  for (const item of items) classifications[item.classification] += 1;
  const readyItems = items.filter((item) => item.plannerStatus === "solver-ready");
  const numericPenalties = readyItems.flatMap((item) =>
    item.totalPenalty === null || item.classification === "audit_gap" ? [] : [item.totalPenalty]);
  const materialPenalties = items.filter((item) => item.classification === "material_penalty")
    .sort((left, right) => (right.totalPenalty ?? 0) - (left.totalPenalty ?? 0));
  const largePenalties = items.filter((item) => item.classification === "large_penalty")
    .sort((left, right) => (right.totalPenalty ?? 0) - (left.totalPenalty ?? 0));
  const assessments = items.filter((item) => item.plannerStatus === "assessment")
    .map((item) => ({
      key: item.key, id: item.id, source: item.source, reason: item.plannerReason,
    }));
  const duplicateKeys: string[] = [];
  const seenKeys = new Set<string>();
  for (const item of items) {
    if (seenKeys.has(item.key)) duplicateKeys.push(item.key);
    seenKeys.add(item.key);
  }

  const constraintRelaxationTotals = {
    maxComponentLevelDistance: { itemCount: 0, totalGain: 0, maximumGain: null as number | null, explainsAllPenaltyAlone: 0, explainsMostPenaltyAlone: 0 },
    allowedShadeCodes: { itemCount: 0, totalGain: 0, maximumGain: null as number | null, explainsAllPenaltyAlone: 0, explainsMostPenaltyAlone: 0 },
    forbiddenShadeCodes: { itemCount: 0, totalGain: 0, maximumGain: null as number | null, explainsAllPenaltyAlone: 0, explainsMostPenaltyAlone: 0 },
  };
  let multipleConstraintsRequired = 0;
  for (const item of items) {
    if (item.classification !== "material_penalty" && item.classification !== "large_penalty") continue;
    const explanations = item.constraintRelaxations.filter((relaxation) =>
      relaxation.explainsMostPenalty && relaxation.gain !== null);
    if (explanations.length === 0) multipleConstraintsRequired += 1;
  }
  for (const item of items) {
    for (const relaxation of item.constraintRelaxations) {
      const total = constraintRelaxationTotals[relaxation.constraintId];
      if (relaxation.gain === null) continue;
      total.itemCount += 1;
      total.totalGain = round(total.totalGain + relaxation.gain);
      total.maximumGain = total.maximumGain === null
        ? relaxation.gain : Math.max(total.maximumGain, relaxation.gain);
      if (relaxation.explainsAllPenalty) total.explainsAllPenaltyAlone += 1;
      if (relaxation.explainsMostPenalty) total.explainsMostPenaltyAlone += 1;
    }
  }

  const solverReady = items.filter((item) => item.plannerStatus === "solver-ready").length;
  const assessmentCount = items.filter((item) => item.plannerStatus === "assessment").length;
  const blockedCount = items.filter((item) => item.plannerStatus === "blocked").length;
  const summary: PlannerConstraintPenaltySummary = {
    total: items.length,
    bySource: {
      calibrationBenchmarkDiagnosis: items.filter((item) => item.source === "calibration_benchmark_diagnosis").length,
      goldenRegistrySynthetic: items.filter((item) => item.source === "golden_registry_synthetic").length,
    },
    plannerStatus: { solverReady, assessment: assessmentCount, blocked: blockedCount },
    classifications,
    maximumPenalty: numericPenalties.length === 0 ? null : Math.max(...numericPenalties),
    medianPenalty: median(numericPenalties),
    materialAndLargeCount: materialPenalties.length + largePenalties.length,
    solverInputCount: solverInputKeys.size,
    uniqueSolverInputCount: solverInputKeys.size,
    solverCalls: counters.solverCalls,
    solverCacheHits: counters.solverCacheHits,
    planCacheHits: counters.planCacheHits,
    solverSearchGapCount: ashBeige.classification === "solver_search_gap" ? 1 : 0,
    elapsedMs: round(performance.now() - started),
    constraintRelaxationTotals,
    multipleConstraintsRequired,
    duplicateKeys,
  };
  return {
    thresholdDefinitions: {
      noPenaltyAtOrBelow: PENALTY_TOLERANCE,
      smallPenaltyAbove: PENALTY_TOLERANCE,
      materialPenaltyAtOrAbove: 0.01,
      largePenaltyAtOrAbove: 0.1,
      largePenaltyBelow: 0.1,
      negativePenaltyTolerance: PENALTY_TOLERANCE,
      singleConstraintExplainsMostShare: EXPLANATION_SHARE,
    },
    constraintInventory: makeConstraintInventory(),
    preflightRules: makePreflightRules(),
    items,
    materialPenalties,
    largePenalties,
    assessments,
    ashBeige,
    summary,
    approvedForFormulaExecution: false,
  };
}

export function isPlannerConstraintPenaltyAuditExecutionApproved(): false {
  return false;
}
