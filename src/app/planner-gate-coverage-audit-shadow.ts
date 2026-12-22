import { performance } from "node:perf_hooks";
import {
  DIAGNOSIS_SCENARIOS,
  runMeasuredDiagnosisSolver,
} from "./mixing-calibration-benchmark-shadow.js";
import {
  planDiagnosisMixShadow,
  type DiagnosisMixPlan,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "./diagnosis-mix-planner-shadow.js";
import {
  GOLDEN_SALON_SYNTHETIC_CASES,
  type GoldenSalonActualZone,
  type GoldenSalonCase,
} from "./golden-salon-case-registry-shadow.js";
import {
  planMultiZoneMixShadow,
  type MultiZoneMixInput,
  type MultiZoneZoneResult,
} from "./multi-zone-mix-planner-shadow.js";
import {
  buildNumericShadeCards,
  type NumericMixCandidate,
} from "../domain/formula/numeric-mix-solver.js";

export const PLANNER_GATE_COVERAGE_THRESHOLD = 0.01;
const SCORE_TOLERANCE = 0.000000001;

export type PlannerGateAuditClassification =
  | "adopted_gain_ok"
  | "rejected_gain_below_threshold"
  | "not_needed_low_score"
  | "missed_gain"
  | "unnecessary_adoption"
  | "audit_gap"
  | "assessment"
  | "blocked";

export type PlannerGateAuditStatus = "solver-ready" | "assessment" | "blocked";

export interface PlannerGateCandidateSnapshot {
  score: number;
  components: readonly { code: string; grams: number }[];
  componentCount: number;
}

export interface PlannerGateAuditItem {
  key: string;
  source: "calibration_benchmark_diagnosis" | "golden_registry_synthetic";
  id: string;
  scenarioId: string | null;
  caseId: string | null;
  zoneId: string;
  sourceType: "synthetic" | null;
  sourceClassification: string;
  plannerStatus: PlannerGateAuditStatus;
  plannerReason: string | null;
  gateDecisionReason: string | null;
  threshold: number;
  selectedLimit: 2 | 3 | null;
  plannerLimit2Score: number | null;
  plannerLimit3Score: number | null;
  limit2Score: number | null;
  limit3Score: number | null;
  scoreGain: number | null;
  limit2Candidate: PlannerGateCandidateSnapshot | null;
  limit3Candidate: PlannerGateCandidateSnapshot | null;
  selectedCandidate: PlannerGateCandidateSnapshot | null;
  classification: PlannerGateAuditClassification;
  auditGapReason: string | null;
  additionalSolverCalls: number;
}

export interface PlannerGateCoverageSummary {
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
  classifications: Record<PlannerGateAuditClassification, number>;
  maxRejectedGain: number | null;
  minAcceptedGain: number | null;
  additionalSolverCalls: number;
  duplicateKeys: string[];
  intentionalRepeatedZoneIds: Array<{
    zoneId: string;
    caseIds: string[];
    rationale: string;
  }>;
}

export interface PlannerGateAshBeigeAudit {
  caseId: string;
  zoneId: string;
  source: "synthetic";
  title: string;
  currentShadeCode: string;
  currentLevel: number | null;
  hairHistory: string;
  porosity: string;
  hairCondition: string | null;
  targetLevel: number;
  targetReflectionWeights: DiagnosisMixTarget["reflection"];
  targetReflectionIntensity: number;
  totalGrams: number;
  serviceType: string | null;
  allowedShadeCodes: readonly string[] | null;
  forbiddenShadeCodes: readonly string[];
  maxComponentLevelDistance: number;
  greyPercentage: number | null;
  greyCoverageStrategy: string | null;
  targetMinimumNaturalComponentShare: number | null;
  plannerMinimumNaturalComponentShare: number;
  limit2Score: number | null;
  limit3Score: number | null;
  scoreGain: number | null;
  gateDecisionReason: string | null;
  selectedLimit: 2 | 3 | null;
  classification: PlannerGateAuditClassification;
  limit2Candidate: PlannerGateCandidateSnapshot | null;
  limit3Candidate: PlannerGateCandidateSnapshot | null;
  actualSeededMix: readonly { code: string; grams: number }[];
  observedResult: {
    level: number;
    reflection: GoldenSalonActualZone["observedReflection"];
    reflectionIntensity: number;
    greyCoveragePercent: number | null;
    outcome: GoldenSalonActualZone["outcome"];
    notes: string | null;
  };
  explanation: string;
}

export interface PlannerGateCoverageAudit {
  threshold: number;
  items: readonly PlannerGateAuditItem[];
  summary: PlannerGateCoverageSummary;
  missedGain: readonly PlannerGateAuditItem[];
  unnecessaryAdoption: readonly PlannerGateAuditItem[];
  auditGaps: readonly PlannerGateAuditItem[];
  ashBeige: PlannerGateAshBeigeAudit;
  elapsedMs: number;
  approvedForFormulaExecution: false;
}

function candidateSnapshot(candidate: NumericMixCandidate | undefined): PlannerGateCandidateSnapshot | null {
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

function statusFromDiagnosis(plan: DiagnosisMixPlan): PlannerGateAuditStatus {
  if (plan.status === "ready-shadow") return "solver-ready";
  if (plan.status === "blocked") return "blocked";
  return "assessment";
}

function statusFromMultiZone(zone: MultiZoneZoneResult): PlannerGateAuditStatus {
  if (zone.status === "ready") return "solver-ready";
  if (zone.status === "blocked") return "blocked";
  return "assessment";
}

function classifyReadyItem(
  selectedLimit: 2 | 3 | null,
  decisionReason: string | null,
  limit2Score: number | null,
  limit3Score: number | null,
  scoreAvailable: boolean,
  limit3ComponentCount: number | null,
): { classification: PlannerGateAuditClassification; scoreGain: number | null; auditGapReason: string | null } {
  if (!scoreAvailable || limit2Score === null || limit3Score === null || selectedLimit === null) {
    return {
      classification: "audit_gap",
      scoreGain: null,
      auditGapReason: "تعذر الوصول إلى درجتي الحدين على هدف وقيود planner نفسيهما.",
    };
  }
  const scoreGain = limit2Score - limit3Score;
  if (selectedLimit === 3) {
    if (limit3ComponentCount === 3 && scoreGain + SCORE_TOLERANCE >= PLANNER_GATE_COVERAGE_THRESHOLD) {
      return { classification: "adopted_gain_ok", scoreGain, auditGapReason: null };
    }
    return {
      classification: "unnecessary_adoption",
      scoreGain,
      auditGapReason: null,
    };
  }
  if (scoreGain + SCORE_TOLERANCE >= PLANNER_GATE_COVERAGE_THRESHOLD) {
    return { classification: "missed_gain", scoreGain, auditGapReason: null };
  }
  if (decisionReason === "below_score_gain_threshold") {
    return { classification: "rejected_gain_below_threshold", scoreGain, auditGapReason: null };
  }
  if (decisionReason === "three_component_not_needed") {
    return { classification: "not_needed_low_score", scoreGain, auditGapReason: null };
  }
  return {
    classification: "audit_gap",
    scoreGain,
    auditGapReason: `سبب البوابة غير متوقع لحالة solver-ready: ${decisionReason ?? "null"}.`,
  };
}

function makeItem(
  args: Omit<PlannerGateAuditItem, "classification" | "scoreGain" | "auditGapReason"> & {
    scoreAvailable: boolean;
  },
): PlannerGateAuditItem {
  if (args.plannerStatus !== "solver-ready") {
    return {
      ...args,
      scoreGain: null,
      classification: args.plannerStatus,
      auditGapReason: null,
    };
  }
  const result = classifyReadyItem(
    args.selectedLimit,
    args.gateDecisionReason,
    args.limit2Score,
    args.limit3Score,
    args.scoreAvailable,
    args.limit3Candidate?.componentCount ?? null,
  );
  return { ...args, ...result };
}

function internalZoneId(zoneId: string, index: number): DiagnosisMixZoneInput["zoneId"] {
  if (zoneId === "roots" || zoneId === "midLengths" || zoneId === "ends") return zoneId;
  const ids: readonly DiagnosisMixZoneInput["zoneId"][] = ["roots", "midLengths", "ends"];
  return ids[index % ids.length] ?? "roots";
}

function measureBenchmarkScenario(
  scenario: (typeof DIAGNOSIS_SCENARIOS)[number],
  cards: ReturnType<typeof buildNumericShadeCards>,
): PlannerGateAuditItem {
  const plan = planDiagnosisMixShadow(scenario.zone, scenario.target, cards);
  if (statusFromDiagnosis(plan) !== "solver-ready") {
    return makeItem({
      key: `benchmark:${scenario.id}`,
      source: "calibration_benchmark_diagnosis",
      id: scenario.id,
      scenarioId: scenario.id,
      caseId: null,
      zoneId: scenario.zone.zoneId,
      sourceType: null,
      sourceClassification: `${scenario.expectedStatus}; expectedReason=${scenario.expectedReason ?? "none"}; expectedNaturalShare=${scenario.expectedNaturalShare}`,
      plannerStatus: statusFromDiagnosis(plan),
      plannerReason: plan.reasonCode,
      gateDecisionReason: plan.threeComponentGate?.decisionReason ?? null,
      threshold: plan.threeComponentGate?.threshold ?? PLANNER_GATE_COVERAGE_THRESHOLD,
      selectedLimit: plan.threeComponentGate?.selectedLimit ?? null,
      plannerLimit2Score: plan.threeComponentGate?.limit2Score ?? null,
      plannerLimit3Score: plan.threeComponentGate?.limit3Score ?? null,
      limit2Score: null,
      limit3Score: null,
      limit2Candidate: null,
      limit3Candidate: null,
      selectedCandidate: null,
      additionalSolverCalls: 0,
      scoreAvailable: false,
    });
  }

  const target2: DiagnosisMixTarget = { ...scenario.target, maxComponents: 2 };
  const target3: DiagnosisMixTarget = { ...scenario.target, maxComponents: 3 };
  const measured2 = runMeasuredDiagnosisSolver(scenario.zone, target2, cards);
  const measured3 = runMeasuredDiagnosisSolver(scenario.zone, target3, cards);
  const candidate2 = candidateSnapshot(measured2.candidates[0]);
  const candidate3 = candidateSnapshot(measured3.candidates[0]);
  const gate = plan.threeComponentGate;
  const independent2 = candidate2?.score ?? null;
  const independent3 = candidate3?.score ?? null;
  const limit2Score = gate?.limit2Score ?? independent2;
  const limit3Score = gate?.limit3Score ?? independent3;
  const mismatch = gate?.limit2Score !== null && gate?.limit2Score !== undefined &&
      independent2 !== null && Math.abs(gate.limit2Score - independent2) > SCORE_TOLERANCE
    ? "limit2 score from planner differs from same-input independent solver measurement."
    : gate?.limit3Score !== null && gate?.limit3Score !== undefined &&
      independent3 !== null && Math.abs(gate.limit3Score - independent3) > SCORE_TOLERANCE
      ? "limit3 score from planner differs from same-input independent solver measurement."
      : null;
  const selected = plan.candidates[0];
  const base = makeItem({
    key: `benchmark:${scenario.id}`,
    source: "calibration_benchmark_diagnosis",
    id: scenario.id,
    scenarioId: scenario.id,
    caseId: null,
    zoneId: scenario.zone.zoneId,
    sourceType: null,
    sourceClassification: `${scenario.expectedStatus}; expectedReason=${scenario.expectedReason ?? "none"}; expectedNaturalShare=${scenario.expectedNaturalShare}`,
    plannerStatus: "solver-ready",
    plannerReason: plan.reasonCode,
    gateDecisionReason: gate?.decisionReason ?? null,
    threshold: gate?.threshold ?? PLANNER_GATE_COVERAGE_THRESHOLD,
    selectedLimit: gate?.selectedLimit ?? null,
    plannerLimit2Score: gate?.limit2Score ?? null,
    plannerLimit3Score: gate?.limit3Score ?? null,
    limit2Score,
    limit3Score,
    limit2Candidate: candidate2,
    limit3Candidate: candidate3,
    selectedCandidate: candidateSnapshot(selected),
    additionalSolverCalls: 2 * (Number(measured2.solverInvoked) + Number(measured3.solverInvoked)),
    scoreAvailable: limit2Score !== null && limit3Score !== null && mismatch === null,
  });
  return mismatch === null ? base : {
    ...base,
    classification: "audit_gap",
    auditGapReason: mismatch,
  };
}

function measureGoldenZone(
  item: GoldenSalonCase,
  zone: MultiZoneMixInput,
  zoneIndex: number,
  planned: MultiZoneZoneResult,
  cards: ReturnType<typeof buildNumericShadeCards>,
): PlannerGateAuditItem {
  const status = statusFromMultiZone(planned);
  if (status !== "solver-ready") {
    return makeItem({
      key: `golden:${item.caseId}:${zone.zoneId}`,
      source: "golden_registry_synthetic",
      id: `${item.caseId}/${zone.zoneId}`,
      scenarioId: null,
      caseId: item.caseId,
      zoneId: zone.zoneId,
      sourceType: "synthetic",
      sourceClassification: item.title,
      plannerStatus: status,
      plannerReason: planned.reasonCode,
      gateDecisionReason: planned.planner.threeComponentGate?.decisionReason ?? null,
      threshold: planned.planner.threeComponentGate?.threshold ?? PLANNER_GATE_COVERAGE_THRESHOLD,
      selectedLimit: planned.planner.threeComponentGate?.selectedLimit ?? null,
      plannerLimit2Score: planned.planner.threeComponentGate?.limit2Score ?? null,
      plannerLimit3Score: planned.planner.threeComponentGate?.limit3Score ?? null,
      limit2Score: null,
      limit3Score: null,
      limit2Candidate: null,
      limit3Candidate: null,
      selectedCandidate: null,
      additionalSolverCalls: 0,
      scoreAvailable: false,
    });
  }
  const plannerZone: DiagnosisMixZoneInput = {
    ...zone.diagnosis.zone,
    zoneId: internalZoneId(zone.zoneId, zoneIndex),
  };
  const plannerTarget: DiagnosisMixTarget = {
    ...zone.diagnosis.target,
    totalGrams: zone.totalGrams,
  };
  const measured2 = runMeasuredDiagnosisSolver(plannerZone, { ...plannerTarget, maxComponents: 2 }, cards);
  const measured3 = runMeasuredDiagnosisSolver(plannerZone, { ...plannerTarget, maxComponents: 3 }, cards);
  const candidate2 = candidateSnapshot(measured2.candidates[0]);
  const candidate3 = candidateSnapshot(measured3.candidates[0]);
  const gate = planned.planner.threeComponentGate;
  const independent2 = candidate2?.score ?? null;
  const independent3 = candidate3?.score ?? null;
  const limit2Score = gate?.limit2Score ?? independent2;
  const limit3Score = gate?.limit3Score ?? independent3;
  const mismatch = gate?.limit2Score !== null && gate?.limit2Score !== undefined &&
      independent2 !== null && Math.abs(gate.limit2Score - independent2) > SCORE_TOLERANCE
    ? "limit2 score from multi-zone planner differs from same-input independent solver measurement."
    : gate?.limit3Score !== null && gate?.limit3Score !== undefined &&
      independent3 !== null && Math.abs(gate.limit3Score - independent3) > SCORE_TOLERANCE
      ? "limit3 score from multi-zone planner differs from same-input independent solver measurement."
      : null;
  const base = makeItem({
    key: `golden:${item.caseId}:${zone.zoneId}`,
    source: "golden_registry_synthetic",
    id: `${item.caseId}/${zone.zoneId}`,
    scenarioId: null,
    caseId: item.caseId,
    zoneId: zone.zoneId,
    sourceType: "synthetic",
    sourceClassification: item.title,
    plannerStatus: "solver-ready",
    plannerReason: planned.reasonCode,
    gateDecisionReason: gate?.decisionReason ?? null,
    threshold: gate?.threshold ?? PLANNER_GATE_COVERAGE_THRESHOLD,
    selectedLimit: gate?.selectedLimit ?? null,
    plannerLimit2Score: gate?.limit2Score ?? null,
    plannerLimit3Score: gate?.limit3Score ?? null,
    limit2Score,
    limit3Score,
    limit2Candidate: candidate2,
    limit3Candidate: candidate3,
    selectedCandidate: candidateSnapshot(planned.zoneCandidate ?? undefined),
    additionalSolverCalls: 2 * (Number(measured2.solverInvoked) + Number(measured3.solverInvoked)),
    scoreAvailable: limit2Score !== null && limit3Score !== null && mismatch === null,
  });
  return mismatch === null ? base : {
    ...base,
    classification: "audit_gap",
    auditGapReason: mismatch,
  };
}

function countsByClassification(items: readonly PlannerGateAuditItem[]): Record<PlannerGateAuditClassification, number> {
  const counts: Record<PlannerGateAuditClassification, number> = {
    adopted_gain_ok: 0,
    rejected_gain_below_threshold: 0,
    not_needed_low_score: 0,
    missed_gain: 0,
    unnecessary_adoption: 0,
    audit_gap: 0,
    assessment: 0,
    blocked: 0,
  };
  for (const item of items) counts[item.classification] += 1;
  return counts;
}

function ashBeigeDetails(
  item: GoldenSalonCase,
  audit: PlannerGateAuditItem,
  planned: MultiZoneZoneResult,
): PlannerGateAshBeigeAudit {
  const input = item.zones.find((zone) => zone.zoneId === audit.zoneId);
  const actual = item.actualZones.find((zone) => zone.zoneId === audit.zoneId);
  if (input === undefined || actual === undefined) {
    throw new Error("Validated Ash-Beige seed input or actual result is missing.");
  }
  const limit2Candidate = audit.limit2Candidate;
  const limit3Candidate = audit.limit3Candidate;
  const gain = audit.scoreGain;
  const explanation = audit.classification === "missed_gain"
    ? `اختير الحد 2 لأن سبب planner هو ${audit.gateDecisionReason}؛ لكن القياس المستقل على الهدف نفسه يعطي مكسباً ${gain?.toFixed(6) ?? "غير متاح"}، وهو لا يقل عن العتبة 0.01. لا يوجد في كود planner حد موثق لتعريف score الحد 2 بأنه قريب من الصفر؛ لذلك لا يجوز إسقاط الحالة كاستثناء منخفض الدرجة.`
    : audit.classification === "not_needed_low_score"
      ? `سبب planner هو ${audit.gateDecisionReason}، ومكسب الحد 2 ناقص الحد 3 يساوي ${gain?.toFixed(6) ?? "غير متاح"}، وهو أقل من عتبة 0.01. لذلك لا يظهر مكسب كافٍ لفرض اعتماد ثلاثة مكونات. لا يعرّف كود planner عتبة مستقلة لاعتبار score الحد 2 قريباً من الصفر.`
      : audit.classification === "audit_gap"
        ? `تعذر حسم التغطية: ${audit.auditGapReason ?? "بيانات القياس غير مكتملة"}.`
        : `النتيجة وفق قاعدة التدقيق: ${audit.classification}؛ مكسب الحدين ${gain?.toFixed(6) ?? "غير متاح"} مقابل عتبة 0.01.`;
  return {
    caseId: item.caseId,
    zoneId: audit.zoneId,
    source: "synthetic",
    title: item.title,
    currentShadeCode: input.diagnosis.zone.currentShadeCode,
    currentLevel: planned.planner.currentLevel,
    hairHistory: input.diagnosis.zone.hairHistory,
    porosity: input.diagnosis.zone.porosity,
    hairCondition: input.diagnosis.zone.hairCondition ?? null,
    targetLevel: input.diagnosis.target.targetLevel,
    targetReflectionWeights: input.diagnosis.target.reflection,
    targetReflectionIntensity: input.diagnosis.target.reflectionIntensity,
    totalGrams: input.totalGrams,
    serviceType: input.diagnosis.zone.serviceType ?? null,
    allowedShadeCodes: input.diagnosis.target.allowedShadeCodes ?? null,
    forbiddenShadeCodes: input.diagnosis.target.forbiddenShadeCodes ?? [],
    maxComponentLevelDistance: input.diagnosis.target.maxComponentLevelDistance ?? 2,
    greyPercentage: input.diagnosis.zone.greyPercentage,
    greyCoverageStrategy: input.diagnosis.zone.greyCoverageStrategy ?? null,
    targetMinimumNaturalComponentShare: input.diagnosis.target.minNaturalComponentShare ?? null,
    plannerMinimumNaturalComponentShare: planned.planner.solverConstraints.naturalComponentMinimumShare,
    limit2Score: audit.limit2Score,
    limit3Score: audit.limit3Score,
    scoreGain: gain,
    gateDecisionReason: audit.gateDecisionReason,
    selectedLimit: audit.selectedLimit,
    classification: audit.classification,
    limit2Candidate,
    limit3Candidate,
    actualSeededMix: actual.components,
    observedResult: {
      level: actual.observedLevel,
      reflection: actual.observedReflection,
      reflectionIntensity: actual.observedReflectionIntensity,
      greyCoveragePercent: actual.observedGreyCoveragePercent,
      outcome: actual.outcome,
      notes: actual.notes ?? null,
    },
    explanation,
  };
}

export function evaluatePlannerGateCoverageAudit(): PlannerGateCoverageAudit {
  const started = performance.now();
  const cards = buildNumericShadeCards();
  const items: PlannerGateAuditItem[] = [];
  for (const scenario of DIAGNOSIS_SCENARIOS) {
    items.push(measureBenchmarkScenario(scenario, cards));
  }

  let ashBeige: PlannerGateAshBeigeAudit | null = null;
  for (const item of GOLDEN_SALON_SYNTHETIC_CASES) {
    const plan = planMultiZoneMixShadow(item.zones);
    for (let index = 0; index < item.zones.length; index += 1) {
      const zone = item.zones[index];
      const planned = plan.zones[index];
      if (zone === undefined || planned === undefined) continue;
      const audit = measureGoldenZone(item, zone, index, planned, cards);
      items.push(audit);
      if (item.caseId === "synthetic-ash-beige-natural-share" && zone.zoneId === "roots") {
        ashBeige = ashBeigeDetails(item, audit, planned);
      }
    }
  }

  const keys = new Set<string>();
  const duplicateKeys: string[] = [];
  for (const item of items) {
    if (keys.has(item.key)) duplicateKeys.push(item.key);
    keys.add(item.key);
  }
  const caseRootOccurrences = GOLDEN_SALON_SYNTHETIC_CASES
    .filter((item) => item.zones.some((zone) => zone.zoneId === "roots"))
    .map((item) => item.caseId);
  const intentionalRepeatedZoneIds = caseRootOccurrences.length > 1 ? [{
    zoneId: "roots",
    caseIds: caseRootOccurrences,
    rationale: "مناطق roots تتكرر في حالات Golden مختلفة عمداً؛ caseId والهدف والخلطة الفعلية مختلفة، لذا فكل عنصر مستقل وليس تكراراً لنفس المنطقة.",
  }] : [];
  const missedGain = items.filter((item) => item.classification === "missed_gain")
    .sort((left, right) => (right.scoreGain ?? -Infinity) - (left.scoreGain ?? -Infinity));
  const unnecessaryAdoption = items.filter((item) => item.classification === "unnecessary_adoption");
  const auditGaps = items.filter((item) => item.classification === "audit_gap");
  const solverReady = items.filter((item) => item.plannerStatus === "solver-ready").length;
  const assessment = items.filter((item) => item.plannerStatus === "assessment").length;
  const blocked = items.filter((item) => item.plannerStatus === "blocked").length;
  const rejectedGains = items.flatMap((item) => item.classification === "rejected_gain_below_threshold" && item.scoreGain !== null ? [item.scoreGain] : []);
  const acceptedGains = items.flatMap((item) => item.classification === "adopted_gain_ok" && item.scoreGain !== null ? [item.scoreGain] : []);
  const summary: PlannerGateCoverageSummary = {
    total: items.length,
    bySource: {
      calibrationBenchmarkDiagnosis: DIAGNOSIS_SCENARIOS.length,
      goldenRegistrySynthetic: items.length - DIAGNOSIS_SCENARIOS.length,
    },
    plannerStatus: { solverReady, assessment, blocked },
    classifications: countsByClassification(items),
    maxRejectedGain: rejectedGains.length === 0 ? null : Math.max(...rejectedGains),
    minAcceptedGain: acceptedGains.length === 0 ? null : Math.min(...acceptedGains),
    additionalSolverCalls: items.reduce((total, item) => total + item.additionalSolverCalls, 0),
    duplicateKeys,
    intentionalRepeatedZoneIds,
  };
  if (ashBeige === null) throw new Error("Required seeded Ash-Beige case was not audited.");
  return {
    threshold: PLANNER_GATE_COVERAGE_THRESHOLD,
    items,
    summary,
    missedGain,
    unnecessaryAdoption,
    auditGaps,
    ashBeige,
    elapsedMs: Number((performance.now() - started).toFixed(3)),
    approvedForFormulaExecution: false,
  };
}

export function isPlannerGateCoverageAuditExecutionApproved(): false {
  return false;
}
