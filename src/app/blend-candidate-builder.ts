import type { ExpertDecisionContext } from "./expert-decision-context.js";
import type { ExpertShadowServiceDecision } from "./expert-shadow-service-decision.js";
import type { TargetAppearance } from "./target-appearance.js";
import { MODA_STYLING_REFLECTION_REFERENCE, modaReflectionFamily, type ModaReflectionFamily } from "../domain/formula/moda-styling-reflection-reference.js";

export interface ModaCatalogShade {
  entryType: string;
  code: string;
  displayName: string;
  family: string;
  depth: number | null;
  reflection: number | null;
}
export interface BlendCandidateComponent { shadeCode: string; percentage: number; role: "PRIMARY" | "SECONDARY" | "NATURAL" | "DEPTH_ANCHOR"; }
export interface BlendCandidateReflectionProxy { digit: number; family: ModaReflectionFamily; sharePercent: number; }
export interface BlendCandidate {
  candidateId: string;
  components: BlendCandidateComponent[];
  nominalLevel: number;
  proxyReflections: BlendCandidateReflectionProxy[];
  proxyPrimaryIntensityPercent: number;
  blendScore: number;
  reasons: string[];
  assumptions: string[];
}
export interface BlendCandidateBuilderInput {
  context: ExpertDecisionContext;
  targetAppearance: TargetAppearance;
  serviceDecision: ExpertShadowServiceDecision;
  catalog: readonly ModaCatalogShade[];
  availableShadeCodes: readonly string[];
}
export interface BlendCandidateBuilderResult {
  status: "CANDIDATES_BUILT" | "NO_CANDIDATES" | "GATED";
  candidates: BlendCandidate[];
  catalogShadeCount: number;
  availableShadeCount: number;
  excludedUnavailable: string[];
  excludedSpecial: string[];
  excludedIncompatible: string[];
  warnings: string[];
  referenceStatus: typeof MODA_STYLING_REFLECTION_REFERENCE.status;
  shadowOnly: true;
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
}
interface ParsedShade {
  code: string;
  depth: number;
  reflections: number[];
  family: string;
}
const FAMILY_DIGIT: Readonly<Record<string, number>> = Object.freeze({
  ASH: 1, PEARL: 2, BEIGE: 2, GOLD: 3, COPPER: 4, RED: 5,
  MAHOGANY: 6, VIOLET: 7, BROWN: 8, OLIVE: 9, NATURAL: 0,
});
const SPECIAL_FAMILIES = new Set(["Chroma", "Toners", "Correctors"]);
function parseShade(entry: ModaCatalogShade): ParsedShade | null {
  if (entry.entryType !== "shade" || SPECIAL_FAMILIES.has(entry.family)) return null;
  const match = /^(10|[1-9])(?:\/([0-9]{1,2}))?$/.exec(entry.code);
  if (!match) return null;
  const depth = Number(match[1]);
  const digits = match[2] ?? "";
  if (digits.length > 2) return null;
  if (digits === "") return { code: entry.code, depth, reflections: [0], family: entry.family };
  if (digits === "00") return { code: entry.code, depth, reflections: [0], family: entry.family };
  const reflections = [...digits].map(Number);
  if (reflections.some(digit => digit < 0 || digit > 9)) return null;
  return { code: entry.code, depth, reflections, family: entry.family };
}
function reflectionFor(shade: ParsedShade): number[] {
  return shade.reflections;
}
function familyDigit(family: string): number | null {
  return FAMILY_DIGIT[family.toUpperCase()] ?? null;
}
function proxyFor(shade: ParsedShade, percentage: number): Map<number, number> {
  const result = new Map<number, number>();
  const [first, second] = reflectionFor(shade);
  if (first === undefined) return result;
  if (second === undefined || first === second) {
    result.set(first, percentage);
    return result;
  }
  result.set(first, (result.get(first) ?? 0) + percentage * 0.7);
  result.set(second, (result.get(second) ?? 0) + percentage * 0.3);
  return result;
}
function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
function compositions(count: number): number[][] {
  const output: number[][] = [];
  const walk = (remaining: number, prefix: number[]): void => {
    if (prefix.length === count - 1) {
      if (remaining >= 5 && remaining % 5 === 0) output.push([...prefix, remaining]);
      return;
    }
    for (let value = 5; value <= remaining - 5 * (count - prefix.length - 1); value += 5) {
      walk(remaining - value, [...prefix, value]);
    }
  };
  walk(100, []);
  return output.filter(parts => parts.every(value => value >= 5));
}
function compatible(primary: number, target: number): boolean {
  return primary === target;
}
export function buildBlendCandidates(input: BlendCandidateBuilderInput): BlendCandidateBuilderResult {
  const targetRange = input.context.targetSummary.targetDepthRange;
  const available = new Set(input.availableShadeCodes);
  const excludedUnavailable = input.catalog.filter(item => item.entryType === "shade" && !available.has(item.code)).map(item => item.code);
  const excludedSpecial = input.catalog.filter(item => item.entryType !== "shade" || SPECIAL_FAMILIES.has(item.family) || item.code === "0/0" || /^(11|12)(?:\\/|$)/.test(item.code) || /\\/[0-9]{3}$/.test(item.code)).map(item => item.code);
  if (targetRange == null) {
    return {
      status: "GATED", candidates: [], catalogShadeCount: 0, availableShadeCount: 0,
      excludedUnavailable, excludedSpecial, excludedIncompatible: [],
      warnings: ["TARGET_DEPTH_RANGE_ABSENT"],
      referenceStatus: MODA_STYLING_REFLECTION_REFERENCE.status,
      shadowOnly: true, approvedForFormulaExecution: false, developerGramsConfirmed: null,
    };
  }
  if (!Number.isFinite(targetRange.min) || !Number.isFinite(targetRange.max) ||
      targetRange.min < 1 || targetRange.max > 10 || targetRange.min > targetRange.max ||
      (typeof input.context.targetSummary.level === "number" &&
        (input.context.targetSummary.level < targetRange.min || input.context.targetSummary.level > targetRange.max))) {
    return {
      status: "GATED", candidates: [], catalogShadeCount: 0, availableShadeCount: 0,
      excludedUnavailable, excludedSpecial, excludedIncompatible: [],
      warnings: ["TARGET_DEPTH_RANGE_INVALID"],
      referenceStatus: MODA_STYLING_REFLECTION_REFERENCE.status,
      shadowOnly: true, approvedForFormulaExecution: false, developerGramsConfirmed: null,
    };
  }
  const targetLevel = (targetRange.min + targetRange.max) / 2;
  const targetPrimary = familyDigit(input.targetAppearance.primaryReflectionFamily);
  const targetSecondary = input.targetAppearance.secondaryReflectionFamily === null
    ? null : familyDigit(input.targetAppearance.secondaryReflectionFamily);
  if (targetPrimary === null) {
    return { status: "NO_CANDIDATES", candidates: [], catalogShadeCount: 0, availableShadeCount: 0, excludedUnavailable, excludedSpecial, excludedIncompatible: [], warnings: [], referenceStatus: MODA_STYLING_REFLECTION_REFERENCE.status, shadowOnly: true, approvedForFormulaExecution: false, developerGramsConfirmed: null };
  }
  const parsed = input.catalog.map(entry => ({ entry, shade: parseShade(entry) }))
    .filter((item): item is { entry: ModaCatalogShade; shade: ParsedShade } => item.shade !== null && available.has(item.shade.code));
  const primary = parsed.filter(({ shade }) => shade.reflections[0] === targetPrimary)
    .sort((a, b) => Math.abs(a.shade.depth - targetLevel) - Math.abs(b.shade.depth - targetLevel) || a.shade.code.localeCompare(b.shade.code));
  const secondary = targetSecondary === null ? [] : parsed.filter(({ entry, shade }) => (shade.reflections.includes(targetSecondary) || (targetSecondary === 2 && /\/(38|81)$/.test(entry.code))) && shade.reflections[0] !== targetPrimary)
    .sort((a, b) => Math.abs(a.shade.depth - targetLevel) - Math.abs(b.shade.depth - targetLevel) || a.shade.code.localeCompare(b.shade.code));
  const natural = parsed.filter(({ shade }) => shade.reflections[0] === 0)
    .sort((a, b) => Math.abs(a.shade.depth - targetLevel) - Math.abs(b.shade.depth - targetLevel) || a.shade.code.localeCompare(b.shade.code));
  const roles = [
    ...primary.slice(0, 4).map(({ shade }) => ({ shade, role: "PRIMARY" as const })),
    ...secondary.slice(0, 3).map(({ shade }) => ({ shade, role: "SECONDARY" as const })),
    ...natural.slice(0, 3).map(({ shade }) => ({ shade, role: "NATURAL" as const })),
  ];
  const selected = new Map<string, { shade: ParsedShade; role: BlendCandidateComponent["role"] }>();
  for (const item of roles) selected.set(item.shade.code, item);
  const anchorDepth = Math.ceil(targetLevel) - 1;
  const naturalAnchor = parsed.filter(({ shade }) =>
    shade.depth === anchorDepth && shade.depth < targetLevel && shade.reflections[0] === 0)
    .sort((a, b) => a.shade.code.localeCompare(b.shade.code))[0];
  const primaryAnchor = primary.length > 1
    ? primary.find(({ shade }) => shade.depth === anchorDepth && shade.depth < targetLevel)
    : undefined;
  const anchor = naturalAnchor ?? primaryAnchor;
  if (anchor) {
    selected.delete(anchor.shade.code);
    selected.set(anchor.shade.code, { shade: anchor.shade, role: "DEPTH_ANCHOR" });
  }
  const excludedIncompatible = parsed.filter(({ shade }) => !selected.has(shade.code) && shade.reflections[0] !== 0).map(({ shade }) => shade.code);
  const pool = [...selected.values()].sort((a, b) => a.role.localeCompare(b.role) || a.shade.code.localeCompare(b.shade.code));
  const generated: BlendCandidate[] = [];
  const keys = new Set<string>();
  const maxSets = Math.min(pool.length, 12);
  for (let mask = 1; mask < (1 << maxSets); mask += 1) {
    const group = pool.filter((_, index) => (mask & (1 << index)) !== 0);
    if (group.length > 4) continue;
    if (!group.some(item => item.role === "PRIMARY")) continue;
    const patterns = compositions(group.length);
    for (const shares of patterns) {
      const anchorIndex = group.findIndex(item => item.role === "DEPTH_ANCHOR");
      if (anchorIndex >= 0 && (shares[anchorIndex] ?? 0) > 20) continue;
      const components = group.map((item, index) => ({ shadeCode: item.shade.code, percentage: shares[index] ?? 0, role: item.role }));
      const key = components.map(item => item.shadeCode + ":" + item.percentage).sort().join("|");
      if (keys.has(key)) continue;
      keys.add(key);
      const nominalLevel = round(group.reduce((sum, item, index) => sum + item.shade.depth * (shares[index] ?? 0) / 100, 0), 2);
      const proxy = new Map<number, number>();
      group.forEach((item, index) => {
        for (const [digit, share] of proxyFor(item.shade, shares[index] ?? 0)) proxy.set(digit, (proxy.get(digit) ?? 0) + share);
      });
      const proxyPrimaryIntensityPercent = round(proxy.get(targetPrimary) ?? 0, 2);
      const primaryError = Math.max(0, input.targetAppearance.primaryIntensityPercent.min - proxyPrimaryIntensityPercent, proxyPrimaryIntensityPercent - input.targetAppearance.primaryIntensityPercent.max);
      const depthError = Math.max(0, targetRange.min - nominalLevel, nominalLevel - targetRange.max);
      const hasSecondarySupport = targetSecondary !== null && (proxy.get(targetSecondary) ?? 0) > 0;
      const secondaryPenalty = targetSecondary !== null && !hasSecondarySupport ? 2 : 0;
      const score = round(Math.max(0, Math.min(100, 100 - depthError * 12 - primaryError * 0.8 - secondaryPenalty - (group.length - 1) * 1.5)), 1);
      generated.push({
        candidateId: "blend-" + components.map(item => item.shadeCode.replace(/[^A-Za-z0-9]/g, "") + "-" + item.percentage).join("-"),
        components,
        nominalLevel,
        proxyReflections: [...proxy.entries()].sort((a, b) => a[0] - b[0]).map(([digit, sharePercent]) => ({ digit, family: modaReflectionFamily(digit) ?? "NATURAL", sharePercent: round(sharePercent, 2) })),
        proxyPrimaryIntensityPercent,
        blendScore: score,
        reasons: ["PRIMARY_REFLECTION_ROLE_PRESENT", "NOMINAL_DEPTH_WEIGHTED_BY_COMPONENT_PERCENT", hasSecondarySupport ? "SECONDARY_SUPPORT_PRESENT" : "SECONDARY_SUPPORT_ABSENT", "DETERMINISTIC_COMPONENT_TEMPLATE"],
        assumptions: ["REFLECTION_CONTRIBUTION_70_30_IS_UNCALIBRATED_SHADOW_PROXY", "NO_PIGMENT_STRENGTH_INFERRED_FROM_SHADE_CODE", "CATALOG_PRESENCE_IS_NOT_STOCK_AVAILABILITY", "SHINE_PRESERVED_AS_TARGET_APPEARANCE_ONLY", "BEIGE_TO_PEARL_BEIGE_SUPPORT_IS_A_CALIBRATABLE_MODELING_HYPOTHESIS", ...(targetSecondary === null ? [] : ["SECONDARY_REFLECTION_ABSENT_PENALTY"]), "SECONDARY_SUPPORT_PREFERENCE_ASSUMPTION", "38_AND_81_BROWN_SERIES_MUTES_ARE_CONTEXTUAL_SHADOW_CANDIDATES_NOT_PEARL_EQUIVALENTS"],
      });
    }
  }
  generated.sort((a, b) => {
    const supportDigit = targetSecondary;
    const aSupport = supportDigit !== null && a.proxyReflections.some(item => item.digit === supportDigit && item.sharePercent > 0) ? 1 : 0;
    const bSupport = supportDigit !== null && b.proxyReflections.some(item => item.digit === supportDigit && item.sharePercent > 0) ? 1 : 0;
    return b.blendScore - a.blendScore || bSupport - aSupport ||
      Math.abs(a.nominalLevel - targetLevel) - Math.abs(b.nominalLevel - targetLevel) ||
      a.components.length - b.components.length || a.candidateId.localeCompare(b.candidateId);
  });
  const diverse: BlendCandidate[] = [];
  const signatures = new Set<string>();
  for (const candidate of generated) {
    const signature = candidate.components.map(item => item.role).sort().join("+");
    if (signatures.has(signature) && diverse.length < 12) continue;
    signatures.add(signature);
    diverse.push(candidate);
    if (diverse.length === 24) break;
  }
  return {
    status: input.serviceDecision.blockerCodes.length > 0 ? "GATED" : diverse.length ? "CANDIDATES_BUILT" : "NO_CANDIDATES",
    candidates: diverse,
    catalogShadeCount: input.catalog.filter(entry => parseShade(entry) !== null).length,
    availableShadeCount: new Set(parsed.map(item => item.shade.code)).size,
    excludedUnavailable,
    excludedSpecial,
    excludedIncompatible,
    warnings: [],
    referenceStatus: MODA_STYLING_REFLECTION_REFERENCE.status,
    shadowOnly: true,
    approvedForFormulaExecution: false,
    developerGramsConfirmed: null,
  };
}
