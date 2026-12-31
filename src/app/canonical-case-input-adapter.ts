import {
  createExpertDecisionContext,
  type ExpertDecisionContext,
} from "./expert-decision-context.js";
import type { CurrentHairDiagnosis } from "./current-hair-diagnosis.js";
import type { EmployeeInputValues } from "./employee-input-values.js";
import type { ReferenceMatchResult } from "./reference-look-matching.js";
import type { TargetSummary } from "./target-observation.js";
import {
  createTargetAppearance,
  type TargetAppearance,
} from "./target-appearance.js";

export interface CanonicalCaseInput {
  employeeInput: EmployeeInputValues;
  diagnosisReadings: CurrentHairDiagnosis;
  targetSummary: Omit<TargetSummary, "targetAppearance">;
  targetAppearance: TargetAppearance;
  referenceMatch: ReferenceMatchResult;
  greyStrategy: ExpertDecisionContext["greyStrategy"];
  constraints: ExpertDecisionContext["constraints"];
  contextId: string;
  createdAt: string;
}

export interface CanonicalCaseInputMapping {
  context: Readonly<ExpertDecisionContext>;
  mappings: readonly string[];
  unmappedEmployeeFields: readonly string[];
}

/**
 * Converts employee-level porosity to the Expert vocabulary. NORMAL is a
 * declared semantic equivalent of MEDIUM; UNKNOWN remains UNKNOWN.
 * The single employee-level reading is copied to each Expert zone because
 * the employee form has no per-zone porosity controls yet. This is an
 * explicit adapter assumption, not a claim that zones were separately read.
 */
function expertPorosity(value: EmployeeInputValues["porosity"]): CurrentHairDiagnosis["zones"]["root"]["porosity"] {
  if (value === "NORMAL") return "MEDIUM";
  return value;
}

function chemicalHistory(
  value: EmployeeInputValues["hairHistory"],
): CurrentHairDiagnosis["global"]["previousChemicalServices"] {
  if (value === "NATURAL") return ["NONE"];
  if (value === "PREVIOUSLY_LIGHTENED") return ["BLEACH"];
  if (value === "PREVIOUSLY_COLORED" || value === "") return ["UNKNOWN"];
  return ["UNKNOWN"];
}

export function buildCanonicalCaseInput(
  input: CanonicalCaseInput,
): CanonicalCaseInputMapping {
  const porosity = expertPorosity(input.employeeInput.porosity);
  const diagnosis: CurrentHairDiagnosis = {
    ...input.diagnosisReadings,
    zones: {
      root: { ...input.diagnosisReadings.zones.root, porosity },
      mid: { ...input.diagnosisReadings.zones.mid, porosity },
      ends: { ...input.diagnosisReadings.zones.ends, porosity },
      faceFrame: { ...input.diagnosisReadings.zones.faceFrame, porosity },
    },
    global: {
      ...input.diagnosisReadings.global,
      previousChemicalServices: chemicalHistory(input.employeeInput.hairHistory),
    },
  };
  const targetAppearance = createTargetAppearance(input.targetAppearance);
  const context = createExpertDecisionContext({
    schemaVersion: 1,
    contextId: input.contextId,
    createdAt: input.createdAt,
    targetSummary: {
      ...input.targetSummary,
      targetAppearance,
    },
    diagnosis,
    referenceMatch: input.referenceMatch,
    greyStrategy: input.greyStrategy,
    constraints: input.constraints,
  });
  return {
    context,
    mappings: [
      "employeeInput.porosity: NORMAL -> MEDIUM; UNKNOWN remains UNKNOWN; applied to all zones as a declared global-reading assumption",
      "employeeInput.hairHistory: NATURAL -> NONE; PREVIOUSLY_LIGHTENED -> BLEACH; PREVIOUSLY_COLORED/empty -> UNKNOWN",
      "targetAppearance: preserved as structured target metadata; not converted to numeric reflection codes",
    ],
    unmappedEmployeeFields: [
      "currentShadeCode (retained in employeeInput; no lossy shade-code parser)",
      "targetLevel and targetReflection (targetSummary.level is the Expert numeric target; targetReflection is not converted to reflection codes)",
      "greyPercentage, stubbornGrey, greyCoverageStrategy (Expert grey readings/strategy remain explicit diagnosis and context inputs)",
      "hairCondition and optional service controls (no exact one-to-one Expert diagnosis fields)",
    ],
  };
}
