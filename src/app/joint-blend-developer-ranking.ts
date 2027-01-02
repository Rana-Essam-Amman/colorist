import { BLEND_CANDIDATE_MAX, BLEND_CANDIDATE_MIN, BLEND_COMPONENT_MAX, BLEND_COMPONENT_MIN, BLEND_PERCENTAGE_TOTAL, isValidBlendPercentage } from "./blend-contract-limits.js";
import {
  createDeveloperVolumeRankingRequest,
  rankDeveloperVolumes,
  type DeveloperVolume,
  type DeveloperVolumeRankingResult,
} from "./developer-volume-ranking.js";
import {
  validateExpertDecisionContext,
  type ExpertDecisionContext,
} from "./expert-decision-context.js";

export const JOINT_BLEND_DEVELOPER_RANKING_STATUSES = [
  "JOINT_CANDIDATES_RANKED", "NEEDS_EMPLOYEE_INPUT", "NEEDS_SAFETY_REVIEW", "NO_CANDIDATES",
] as const;
export const JOINT_BLEND_DEVELOPER_RANKING_ERROR_CODES = [
  "INPUT_NOT_OBJECT", "UNKNOWN_FIELD", "REQUIRED_FIELD_ABSENT", "INVALID_TYPE",
  "SCHEMA_VERSION_UNSUPPORTED", "INVALID_IDENTIFIER", "INVALID_TIMESTAMP",
  "INVALID_ENUM_VALUE", "NUMBER_OUT_OF_RANGE", "DUPLICATE_VALUE",
  "INVALID_SHADE_CODE", "INVALID_CONTEXT",
] as const;
export type JointBlendDeveloperRankingStatus =
  (typeof JOINT_BLEND_DEVELOPER_RANKING_STATUSES)[number];
export type JointBlendDeveloperRankingErrorCode =
  (typeof JOINT_BLEND_DEVELOPER_RANKING_ERROR_CODES)[number];
export interface JointBlendComponent { shadeCode: string; percentage: number; }
export interface JointBlendInput {
  candidateId: string;
  components: JointBlendComponent[];
  predictedLevel: number;
  naturalShare: number;
  blendScore: number;
  componentRoles?: Array<{ shadeCode: string; percentage: number; role: "PRIMARY" | "SECONDARY" | "NATURAL" | "DEPTH_ANCHOR" }>;
}
export interface JointBlendDeveloperRankingRequest {
  schemaVersion: 1;
  rankingId: string;
  createdAt: string;
  context: ExpertDecisionContext;
  blends: JointBlendInput[];
  availableVolumes?: DeveloperVolume[];
  maxCandidates?: number;
}
export interface JointBlendDeveloperRankingError {
  code: JointBlendDeveloperRankingErrorCode;
  path: string;
}
export interface JointBlendDeveloperRankingValidation {
  valid: boolean;
  errors: JointBlendDeveloperRankingError[];
}
export interface JointBlendDeveloperCandidate {
  rank: number;
  candidateId: string;
  components: JointBlendComponent[];
  predictedLevel: number;
  naturalShare: number;
  blendScore: number;
  volume: DeveloperVolume;
  developerScore: number;
  jointScore: number;
  liftDelta: number | null;
  fragileHair: boolean;
  developerReasons: DeveloperVolumeRankingResult["candidates"][number]["reasons"];
  developerWarnings: DeveloperVolumeRankingResult["candidates"][number]["warnings"];
}
export interface JointBlendDeveloperRankingResult {
  status: JointBlendDeveloperRankingStatus;
  blendCount: number;
  evaluatedPairCount: number;
  scoreWeights: Readonly<{ blend: 0.65; developer: 0.35 }>;
  contextBlockers: string[];
  contextWarnings: string[];
  candidates: JointBlendDeveloperCandidate[];
}
const ROOT = ["schemaVersion", "rankingId", "createdAt", "context", "blends", "availableVolumes", "maxCandidates"] as const;
const BLEND = ["candidateId", "components", "predictedLevel", "naturalShare", "blendScore", "componentRoles"] as const;
const REQUIRED_BLEND = ["candidateId", "components", "predictedLevel", "naturalShare", "blendScore"] as const;
const COMPONENT = ["shadeCode", "percentage"] as const;
const VOLUMES = [10, 20, 30, 40] as const;
const IDENTIFIER = /^[A-Za-z0-9_-]+$/;
const SHADE = /^[A-Za-z0-9/-]+$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
type Obj = Record<string, unknown>;
function record(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function own(value: Obj, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}
function add(errors: JointBlendDeveloperRankingError[], code: JointBlendDeveloperRankingErrorCode, path: string): void {
  errors.push({ code, path });
}
function keys(value: Obj, allowed: readonly string[], required: readonly string[], path: string, errors: JointBlendDeveloperRankingError[]): void {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) add(errors, "UNKNOWN_FIELD", path ? path + "." + key : key);
  for (const key of required) if (!own(value, key)) add(errors, "REQUIRED_FIELD_ABSENT", path ? path + "." + key : key);
}
function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
function validComponentRoles(value:unknown,components:unknown,path:string,
  errors:JointBlendDeveloperRankingError[]):boolean{
  if(!Array.isArray(value)||!Array.isArray(components)){add(errors,"INVALID_TYPE",path);return false;}
  let valid=true;
  if(value.length!==components.length){add(errors,"NUMBER_OUT_OF_RANGE",path);valid=false;}
  value.forEach((item,index)=>{
    const itemPath=path+"."+index;
    if(!record(item)){add(errors,"INVALID_TYPE",itemPath);valid=false;return;}
    keys(item,["shadeCode","percentage","role"],["shadeCode","percentage","role"],itemPath,errors);
    const component=components[index];
    if(!record(component)||item.shadeCode!==component.shadeCode||item.percentage!==component.percentage){
      add(errors,"INVALID_TYPE",itemPath);valid=false;
    }
    if(!["PRIMARY","SECONDARY","NATURAL","DEPTH_ANCHOR"].some(role=>role===item.role)){
      add(errors,"INVALID_ENUM_VALUE",itemPath+".role");valid=false;
    }
  });
  return valid;
}
function validComponents(value: unknown, path: string, errors: JointBlendDeveloperRankingError[]): value is JointBlendComponent[] {
  if (!Array.isArray(value)) { add(errors, "INVALID_TYPE", path); return false; }
  let valid = true;
  if (value.length < BLEND_COMPONENT_MIN || value.length > BLEND_COMPONENT_MAX) { add(errors, "NUMBER_OUT_OF_RANGE", path); valid = false; }
  const seen = new Set<string>();
  let total = 0;
  let totalValid = true;
  value.forEach((item, index) => {
    const p = path + "." + index;
    if (!record(item)) { add(errors, "INVALID_TYPE", p); valid = false; totalValid = false; return; }
    keys(item, COMPONENT, ["shadeCode", "percentage"], p, errors);
    if (own(item, "shadeCode")) {
      if (typeof item.shadeCode !== "string") add(errors, "INVALID_TYPE", p + ".shadeCode");
      else if (!SHADE.test(item.shadeCode)) add(errors, "INVALID_SHADE_CODE", p + ".shadeCode");
      else if (seen.has(item.shadeCode)) add(errors, "DUPLICATE_VALUE", p + ".shadeCode");
      else seen.add(item.shadeCode);
    }
    if (own(item, "percentage")) {
      if (!finite(item.percentage) || !isValidBlendPercentage(item.percentage)) {
        add(errors, "INVALID_TYPE", p + ".percentage"); totalValid = false;
      } else if (item.percentage < 5 || item.percentage > BLEND_PERCENTAGE_TOTAL) {
        add(errors, "NUMBER_OUT_OF_RANGE", p + ".percentage"); totalValid = false;
      } else total += item.percentage;
    } else totalValid = false;
  });
  if (totalValid && total !== 100) add(errors, "NUMBER_OUT_OF_RANGE", path);
  return valid;
}
function sort(errors: JointBlendDeveloperRankingError[]): void {
  const order = new Map(JOINT_BLEND_DEVELOPER_RANKING_ERROR_CODES.map((code, index) => [code, index]));
  errors.sort((a, b) => (order.get(a.code)! - order.get(b.code)!) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
export function validateJointBlendDeveloperRankingRequest(input: unknown): JointBlendDeveloperRankingValidation {
  const errors: JointBlendDeveloperRankingError[] = [];
  if (!record(input)) return { valid: false, errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }] };
  keys(input, ROOT, ["schemaVersion", "rankingId", "createdAt", "context", "blends"], "", errors);
  if (own(input, "schemaVersion")) {
    if (!finite(input.schemaVersion)) add(errors, "INVALID_TYPE", "schemaVersion");
    else if (input.schemaVersion !== 1) add(errors, "SCHEMA_VERSION_UNSUPPORTED", "schemaVersion");
  }
  if (own(input, "rankingId")) {
    if (typeof input.rankingId !== "string") add(errors, "INVALID_TYPE", "rankingId");
    else if (!IDENTIFIER.test(input.rankingId)) add(errors, "INVALID_IDENTIFIER", "rankingId");
  }
  if (own(input, "createdAt")) {
    if (typeof input.createdAt !== "string") add(errors, "INVALID_TYPE", "createdAt");
    else if (!TIMESTAMP.test(input.createdAt) || !Number.isFinite(Date.parse(input.createdAt))) add(errors, "INVALID_TIMESTAMP", "createdAt");
  }
  if (own(input, "context")) {
    const result = validateExpertDecisionContext(input.context);
    for (const error of result.errors) add(errors, "INVALID_CONTEXT", error.path === "root" ? "context" : "context." + error.path);
  }
  if (own(input, "blends")) {
    if (!Array.isArray(input.blends)) add(errors, "INVALID_TYPE", "blends");
    else {
      if (input.blends.length < BLEND_CANDIDATE_MIN || input.blends.length > BLEND_CANDIDATE_MAX) add(errors, "NUMBER_OUT_OF_RANGE", "blends");
      const ids = new Set<string>();
      const signatures = new Set<string>();
      input.blends.forEach((blend, index) => {
        const path = "blends." + index;
        if (!record(blend)) { add(errors, "INVALID_TYPE", path); return; }
        keys(blend, BLEND, REQUIRED_BLEND, path, errors);
        if (own(blend, "candidateId")) {
          if (typeof blend.candidateId !== "string") add(errors, "INVALID_TYPE", path + ".candidateId");
          else if (!IDENTIFIER.test(blend.candidateId)) add(errors, "INVALID_IDENTIFIER", path + ".candidateId");
          else if (ids.has(blend.candidateId)) add(errors, "DUPLICATE_VALUE", path + ".candidateId");
          else ids.add(blend.candidateId);
        }
        let componentsValid = false;
        if (own(blend, "components")) componentsValid = validComponents(blend.components, path + ".components", errors);
        if (componentsValid && own(blend, "componentRoles")) validComponentRoles(blend.componentRoles, blend.components, path + ".componentRoles", errors);
        if (componentsValid) {
          const signature = (blend.components as JointBlendComponent[]).map(c => c.shadeCode + ":" + c.percentage).sort().join("|");
          if (signatures.has(signature)) add(errors, "DUPLICATE_VALUE", path + ".components");
          else signatures.add(signature);
        }
        for (const field of ["predictedLevel", "naturalShare", "blendScore"] as const) {
          if (!own(blend, field)) continue;
          const value = blend[field];
          if (!finite(value)) add(errors, "INVALID_TYPE", path + "." + field);
          else if (field === "predictedLevel" && (value < 1 || value > 10)) add(errors, "NUMBER_OUT_OF_RANGE", path + "." + field);
          else if (field === "naturalShare" && (value < 0 || value > 1)) add(errors, "NUMBER_OUT_OF_RANGE", path + "." + field);
          else if (field === "blendScore" && (value < 0 || value > 100)) add(errors, "NUMBER_OUT_OF_RANGE", path + "." + field);
        }
      });
    }
  }
  if (own(input, "availableVolumes")) {
    if (!Array.isArray(input.availableVolumes)) add(errors, "INVALID_TYPE", "availableVolumes");
    else {
      const seen = new Set<number>();
      input.availableVolumes.forEach((volume, index) => {
        const path = "availableVolumes." + index;
        if (!finite(volume) || !Number.isInteger(volume)) add(errors, "INVALID_TYPE", path);
        else if (!VOLUMES.some(v => v === volume)) add(errors, "INVALID_ENUM_VALUE", path);
        else if (seen.has(volume)) add(errors, "DUPLICATE_VALUE", path);
        else seen.add(volume);
      });
    }
  }
  if (own(input, "maxCandidates")) {
    const value = input.maxCandidates;
    if (!finite(value) || !Number.isInteger(value)) add(errors, "INVALID_TYPE", "maxCandidates");
    else if (value < 1 || value > BLEND_CANDIDATE_MAX) add(errors, "NUMBER_OUT_OF_RANGE", "maxCandidates");
  }
  sort(errors);
  return { valid: errors.length === 0, errors };
}
function clone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => clone(item)) as T;
  if (record(value)) {
    const result: Obj = {};
    for (const [key, item] of Object.entries(value)) result[key] = clone(item);
    return result as T;
  }
  return value;
}
function freeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) freeze(item);
  }
  return value;
}
export function createJointBlendDeveloperRankingRequest(input: unknown): Readonly<JointBlendDeveloperRankingRequest> {
  const validation = validateJointBlendDeveloperRankingRequest(input);
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new Error(first ? first.code + " at " + first.path : "INVALID_JOINT_BLEND_DEVELOPER_RANKING_REQUEST at root");
  }
  return freeze(clone(input) as JointBlendDeveloperRankingRequest);
}
function roundedScore(blend: number, developer: number): number {
  const raw = 0.65 * blend + 0.35 * developer;
  return Math.max(0, Math.min(100, Math.floor(raw * 10 + 0.5 + Number.EPSILON) / 10));
}
interface Pair extends JointBlendDeveloperCandidate { sequence: number; }
function compare(a: Pair, b: Pair): number {
  return b.jointScore - a.jointScore || b.blendScore - a.blendScore ||
    b.developerScore - a.developerScore || a.volume - b.volume ||
    (a.candidateId < b.candidateId ? -1 : a.candidateId > b.candidateId ? 1 : 0);
}
export function rankJointBlendDeveloperCandidates(
  request: Readonly<JointBlendDeveloperRankingRequest>,
): JointBlendDeveloperRankingResult {
  const validation = validateJointBlendDeveloperRankingRequest(request);
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new Error(first ? first.code + " at " + first.path : "INVALID_JOINT_BLEND_DEVELOPER_RANKING_REQUEST at root");
  }
  const volumes = request.availableVolumes ?? [10, 20, 30, 40];
  const maxCandidates = request.maxCandidates ?? 5;
  const pairs: Pair[] = [];
  let contextResult: DeveloperVolumeRankingResult | null = null;
  let sequence = 0;
  for (const blend of request.blends) {
    const developerInput = {
      schemaVersion: 1 as const,
      rankingId: request.rankingId + "-" + blend.candidateId,
      createdAt: request.createdAt,
      context: request.context,
      blend: {
        components: blend.components.map(({ shadeCode, percentage }) => ({ shadeCode, percentage })),
        predictedLevel: blend.predictedLevel,
        naturalShare: blend.naturalShare,
      },
      ...(request.availableVolumes === undefined ? {} : { availableVolumes: request.availableVolumes }),
    };
    let developerRequest: ReturnType<typeof createDeveloperVolumeRankingRequest>;
    try {
      developerRequest = createDeveloperVolumeRankingRequest(developerInput);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unknown developer request error";
      throw new Error("INTERNAL_DEVELOPER_REQUEST_INCONSISTENCY at blends." + blend.candidateId + ": " + detail);
    }
    const result = rankDeveloperVolumes(developerRequest);
    if (contextResult === null) contextResult = result;
    if (result.status === "VOLUMES_RANKED") {
      for (const candidate of result.candidates) {
        pairs.push({
          rank: 0, candidateId: blend.candidateId, components: clone(blend.components),
          predictedLevel: blend.predictedLevel, naturalShare: blend.naturalShare,
          blendScore: blend.blendScore, volume: candidate.volume,
          developerScore: candidate.score, jointScore: roundedScore(blend.blendScore, candidate.score),
          liftDelta: result.liftDelta, fragileHair: result.fragileHair,
          developerReasons: candidate.reasons, developerWarnings: candidate.warnings,
          sequence: sequence++,
        });
      }
    }
  }
  const context = contextResult;
  let status: JointBlendDeveloperRankingStatus;
  if (context?.status === "NEEDS_SAFETY_REVIEW") status = "NEEDS_SAFETY_REVIEW";
  else if (context?.status === "NEEDS_EMPLOYEE_INPUT") status = "NEEDS_EMPLOYEE_INPUT";
  else if (context?.status === "NO_CANDIDATES" || pairs.length === 0) status = "NO_CANDIDATES";
  else status = "JOINT_CANDIDATES_RANKED";
  let selected: Pair[] = [];
  if (status === "JOINT_CANDIDATES_RANKED") {
    const ordered = [...pairs].sort(compare);
    const counts = new Map<string, number>();
    const remaining: Pair[] = [];
    for (const pair of ordered) {
      const count = counts.get(pair.candidateId) ?? 0;
      if (count < 2 && selected.length < maxCandidates) {
        selected.push(pair); counts.set(pair.candidateId, count + 1);
      } else remaining.push(pair);
    }
    if (selected.length < maxCandidates) selected = selected.concat(remaining.slice(0, maxCandidates - selected.length));
    selected.sort(compare);
    selected = selected.map((pair, index) => ({ ...pair, rank: index + 1 }));
  }
  const weights = freeze({ blend: 0.65 as const, developer: 0.35 as const });
  return freeze({
    status, blendCount: request.blends.length,
    evaluatedPairCount: status === "JOINT_CANDIDATES_RANKED" ? request.blends.length * volumes.length : 0,
    scoreWeights: weights,
    contextBlockers: context ? [...context.contextBlockers] : [],
    contextWarnings: context ? [...context.contextWarnings] : [],
    candidates: selected.map(({ sequence: _sequence, ...candidate }) => candidate),
  });
}
