import type { HairDiagnosisSnapshot } from "./inference-evidence-contracts.js";
import { inferFourZoneServiceShadow, type FourZoneInferenceResult, type FourZoneInferenceInput } from "./four-zone-inference-orchestrator-shadow.js";
import type { TargetProfile, TargetZoneId } from "./target-profile-candidate-ranking.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import type { EmployeeHairCondition, EmployeeHairHistory } from "./employee-input-values.js";
import type { GreyCoverageStrategy, ServicePattern } from "./service-planner-shadow.js";
import type { UnderlyingWarmth } from "./directional-outcome-estimator-shadow.js";

export type ConsultationZoneId = Exclude<TargetZoneId, "global">;
export interface ConsultationZoneDraft {
  zoneId: ConsultationZoneId;
  enabled: boolean;
  targetLevel: string;
  primaryReflection: string;
  secondaryReflection: string;
  mutingReflection: string;
  saturation: TargetProfile["saturation"];
  currentLevel: string;
  greyPercentage: string;
  dyeHistory: EmployeeHairHistory;
  previousLightening: "" | "YES" | "NO";
  porosity: HairPorosity | "";
  damage: EmployeeHairCondition | "";
  greyStrategy?: GreyCoverageStrategy | undefined;
  underlyingWarmth?: UnderlyingWarmth | undefined;
}
export interface ConsultationSimulationDraft {
  confirmed: boolean;
  pattern: ServicePattern;
  zones: readonly ConsultationZoneDraft[];
}
export interface ConsultationSimulationOutcome {
  result: FourZoneInferenceResult | null;
  errors: readonly string[];
}
const zoneLabels: Record<ConsultationZoneId, string> = {
  roots: "الجذور", "mid-lengths": "منتصف الأطوال", ends: "الأطراف", "face-frame": "إطار الوجه",
};
function readNumber(value: string, min: number, max: number, integer = false): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max || (integer && !Number.isInteger(parsed))) return null;
  return parsed;
}
function diagnosisFor(zone: ConsultationZoneDraft): HairDiagnosisSnapshot {
  const currentLevel = readNumber(zone.currentLevel, 1, 10);
  const greyPercentage = readNumber(zone.greyPercentage, 0, 100);
  const previousLightening = zone.previousLightening === "" ? null : zone.previousLightening === "YES";
  const porosity: HairPorosity | null = zone.porosity === "" ? null : zone.porosity;
  const damage: EmployeeHairCondition | null = zone.damage === "" ? null : zone.damage;
  const unprovidedFields: HairDiagnosisSnapshot["unprovidedFields"][number][] = [];
  if (currentLevel === null) unprovidedFields.push("currentLevel");
  if (zone.dyeHistory === "") unprovidedFields.push("hairHistory");
  if (greyPercentage === null) unprovidedFields.push("greyPercentage");
  if (previousLightening === null) unprovidedFields.push("previousLightening");
  if (porosity === null || porosity === "UNKNOWN") unprovidedFields.push("porosity");
  if (damage === null) unprovidedFields.push("hairCondition");
  return {
    zoneId: zone.zoneId, currentLevel, greyPercentage, dyeHistory: zone.dyeHistory,
    previousLightening, porosity, damage, confidence: null, unprovidedFields, evidence: [],
  };
}
function targetFor(zone: ConsultationZoneDraft, targetLevel: number, primaryReflection: number): TargetProfile {
  const secondaryReflection = zone.secondaryReflection.trim() === "" ? null : readNumber(zone.secondaryReflection, 0, 9, true);
  const mutingReflection = zone.mutingReflection.trim() === "" ? null : readNumber(zone.mutingReflection, 0, 9, true);
  return {
    zoneId: zone.zoneId, targetLevel, primaryReflection, saturation: zone.saturation, source: "EMPLOYEE_CONFIRMED",
    ...(secondaryReflection === null ? {} : { secondaryReflection }),
    ...(mutingReflection === null ? {} : { mutingReflection }),
  };
}
export function simulateEmployeeConsultationShadow(draft: ConsultationSimulationDraft): ConsultationSimulationOutcome {
  const errors: string[] = [];
  if (!draft.confirmed) errors.push("أكدي أن ملف الهدف هو الهدف المطلوب قبل المحاكاة.");
  const enabled = draft.zones.filter((zone) => zone.enabled);
  if (enabled.length === 0) errors.push("فعّلي منطقة واحدة على الأقل.");
  const seen = new Set<ConsultationZoneId>();
  for (const zone of enabled) {
    if (seen.has(zone.zoneId)) errors.push(`المنطقة ${zoneLabels[zone.zoneId]} مكررة.`);
    seen.add(zone.zoneId);
    const targetLevel = readNumber(zone.targetLevel, 1, 10);
    const primary = readNumber(zone.primaryReflection, 0, 9, true);
    if (targetLevel === null) errors.push(`مستوى الهدف في ${zoneLabels[zone.zoneId]} يجب أن يكون بين 1 و10.`);
    if (primary === null) errors.push(`الانعكاس الأساسي في ${zoneLabels[zone.zoneId]} يجب أن يكون رقماً صحيحاً من 0 إلى 9.`);
    if (zone.secondaryReflection.trim() !== "" && readNumber(zone.secondaryReflection, 0, 9, true) === null) errors.push(`الانعكاس الثانوي في ${zoneLabels[zone.zoneId]} يجب أن يكون رقماً صحيحاً من 0 إلى 9.`);
    if (zone.mutingReflection.trim() !== "" && readNumber(zone.mutingReflection, 0, 9, true) === null) errors.push(`الانعكاس المهدئ في ${zoneLabels[zone.zoneId]} يجب أن يكون رقماً صحيحاً من 0 إلى 9.`);
    if (zone.currentLevel.trim() !== "" && readNumber(zone.currentLevel, 1, 10) === null) errors.push(`المستوى الحالي في ${zoneLabels[zone.zoneId]} يجب أن يكون بين 1 و10.`);
    if (zone.greyPercentage.trim() !== "" && readNumber(zone.greyPercentage, 0, 100) === null) errors.push(`نسبة الشيب في ${zoneLabels[zone.zoneId]} يجب أن تكون بين 0 و100.`);
  }
  if (errors.length > 0) return { result: null, errors };
  const zoneInputs: FourZoneInferenceInput[] = enabled.map((zone) => {
    const targetLevel = readNumber(zone.targetLevel, 1, 10);
    const primary = readNumber(zone.primaryReflection, 0, 9, true);
    if (targetLevel === null || primary === null) throw new Error("CONSULTATION_VALIDATION_INVARIANT");
    return {
      targetProfile: targetFor(zone, targetLevel, primary),
      diagnosis: diagnosisFor(zone),
      ...(zone.greyStrategy === undefined ? {} : { greyStrategy: zone.greyStrategy }),
      ...(zone.underlyingWarmth === undefined ? {} : { underlyingWarmth: zone.underlyingWarmth }),
    };
  });
  try {
    return { result: inferFourZoneServiceShadow({ pattern: draft.pattern, zoneInputs }), errors: [] };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "CONSULTATION_INPUT_INVALID";
    return { result: null, errors: [`تعذّر بناء المحاكاة: ${reason}`] };
  }
}
export const CONSULTATION_ZONE_LABELS = zoneLabels;
