import type { ServiceType } from "../../../src/domain/diagnosis/client-diagnosis-types.js";
import type { EvidenceRegistry } from "./evidence-registry-validation.js";

export interface DiagnosisClaimMapping {
  mappingId: string;
  brand: "Elgon";
  market: string;
  productLine: string;
  serviceType: ServiceType;
  requiredDiagnosisFields: string[];
  requiredClaimIds: string[];
  status: "proposed";
  reviewStatus: "not_reviewed";
  executionStatus: "not_executable";
}

export interface DiagnosisClaimMappingRegistry {
  schemaVersion: 1;
  mappings: DiagnosisClaimMapping[];
}

export type DiagnosisClaimMappingValidationStatus =
  | "valid_empty_registry"
  | "valid_proposals"
  | "invalid_registry";

export interface DiagnosisClaimMappingValidation {
  status: DiagnosisClaimMappingValidationStatus;
  reasonCodes: string[];
  mappingCount: number;
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

const diagnosisFieldPaths = new Set([
  "service",
  "currentSwatchId",
  "targetSwatchId",
  "length",
  "density",
  "zones.roots.naturalLevel",
  "zones.roots.artificialLevel",
  "zones.roots.shadeCode",
  "zones.roots.greyPercent",
  "zones.roots.porosity",
  "zones.roots.condition",
  "zones.roots.resistantOrCoarse",
  "zones.midLengths.naturalLevel",
  "zones.midLengths.artificialLevel",
  "zones.midLengths.shadeCode",
  "zones.midLengths.greyPercent",
  "zones.midLengths.porosity",
  "zones.midLengths.condition",
  "zones.midLengths.resistantOrCoarse",
  "zones.ends.naturalLevel",
  "zones.ends.artificialLevel",
  "zones.ends.shadeCode",
  "zones.ends.greyPercent",
  "zones.ends.porosity",
  "zones.ends.condition",
  "zones.ends.resistantOrCoarse",
  "chemicalHistory.completeness",
  "chemicalHistory.entries",
  "strandTest",
  "allergyAlertTest",
  "scalpAssessment",
  "assessmentLighting"
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

export function validateDiagnosisClaimMappingRegistry(
  input: unknown,
  evidenceRegistry: EvidenceRegistry,
  expectedScope: { market: string; productLine: string }
): DiagnosisClaimMappingValidation {
  const invalid = (reasonCodes: string[], mappingCount = 0): DiagnosisClaimMappingValidation => ({
    status: "invalid_registry",
    reasonCodes,
    mappingCount,
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  });

  if (!isRecord(input) || input.schemaVersion !== 1 || !Array.isArray(input.mappings)) {
    return invalid(["invalid_registry_shape"]);
  }

  const mappings = input.mappings;
  if (mappings.length === 0) {
    return {
      status: "valid_empty_registry",
      reasonCodes: ["no_diagnosis_claim_mappings_configured"],
      mappingCount: 0,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    };
  }

  const claimById = new Map(evidenceRegistry.claims.map((claim) => [claim.claimId, claim]));
  const conflictsByClaim = new Set(
    evidenceRegistry.conflicts
      .filter((conflict) => conflict.status === "open" || conflict.status === "unresolved")
      .flatMap((conflict) => conflict.claimIds)
  );
  const ids: string[] = [];
  const reasons: string[] = [];

  for (const rawMapping of mappings) {
    if (!isRecord(rawMapping)) {
      reasons.push("mapping_not_object");
      continue;
    }

    const {
      mappingId, brand, market, productLine, serviceType,
      requiredDiagnosisFields, requiredClaimIds, status, reviewStatus, executionStatus
    } = rawMapping;

    if (typeof mappingId !== "string" || !/^D2C-[A-Z0-9-]+$/.test(mappingId)) {
      reasons.push("invalid_mapping_id");
    } else {
      ids.push(mappingId);
    }
    if (brand !== "Elgon" || market !== expectedScope.market ||
        productLine !== expectedScope.productLine) {
      reasons.push("mapping_scope_mismatch");
    }
    if (typeof serviceType !== "string" ||
        !["fullColor", "rootRetouch", "colorUnification", "greyCoverage",
          "colorWithHighlights", "highlightsOnly", "babylights", "balayage",
          "partialHighlights", "fullHighlights", "lowlights", "tonerAfterLightening",
          "colorCorrection", "lightening", "bleachAndColor", "repigmentation"].includes(serviceType)) {
      reasons.push("unsupported_service_type");
    }
    if (!Array.isArray(requiredDiagnosisFields) || requiredDiagnosisFields.length === 0 ||
        !requiredDiagnosisFields.every((field) => typeof field === "string" && diagnosisFieldPaths.has(field)) ||
        !unique(requiredDiagnosisFields as string[])) {
      reasons.push("invalid_required_diagnosis_fields");
    }
    if (!Array.isArray(requiredClaimIds) || requiredClaimIds.length === 0 ||
        !requiredClaimIds.every((claimId) => typeof claimId === "string") ||
        !unique(requiredClaimIds as string[])) {
      reasons.push("invalid_required_claim_ids");
    } else {
      for (const claimId of requiredClaimIds as string[]) {
        const claim = claimById.get(claimId);
        if (!claim) {
          reasons.push("claim_not_registered");
          continue;
        }
        if (claim.scope.brand !== "Elgon" || claim.scope.market !== expectedScope.market ||
            claim.scope.productLine !== expectedScope.productLine) {
          reasons.push("claim_scope_mismatch");
        }
        if (claim.executionStatus !== "not_executable") {
          reasons.push("claim_execution_boundary_violated");
        }
        if (conflictsByClaim.has(claimId)) {
          reasons.push("claim_has_unresolved_conflict");
        }
      }
    }
    if (status !== "proposed" || reviewStatus !== "not_reviewed" ||
        executionStatus !== "not_executable") {
      reasons.push("mapping_requires_separate_review_workflow");
    }
  }

  if (!unique(ids)) reasons.push("duplicate_mapping_id");
  return reasons.length > 0
    ? invalid([...new Set(reasons)], mappings.length)
    : {
        status: "valid_proposals",
        reasonCodes: ["proposals_are_not_approved_or_resolvable"],
        mappingCount: mappings.length,
        formulaGenerationAllowed: false,
        chemicalExecutionAllowed: false
      };
}
