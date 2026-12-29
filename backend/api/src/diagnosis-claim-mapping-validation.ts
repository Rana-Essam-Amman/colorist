import { SERVICE_TYPES } from "../../../src/domain/diagnosis/client-diagnosis-types.js";
import { findClaimProvenanceGaps } from "./claim-evidence-provenance.js";
import { isTrustedEvidenceRegistry, type EvidenceRegistry } from "./evidence-registry-validation.js";
import {
  isDiagnosisFieldPath,
  type DiagnosisClaimMappingValidation
} from "./diagnosis-claim-mapping-contracts.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUniqueStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string") &&
    new Set(value).size === value.length;
}

const mappingKeys = new Set([
  "mappingId", "brand", "market", "productLine", "serviceType",
  "requiredDiagnosisFields", "requiredClaimIds", "status", "reviewStatus", "executionStatus"
]);

function invalid(reasonCodes: string[], mappingCount = 0): DiagnosisClaimMappingValidation {
  return {
    status: "invalid_registry",
    reasonCodes,
    mappingCount,
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  };
}

export function validateDiagnosisClaimMappingRegistry(
  input: unknown,
  evidenceRegistry: EvidenceRegistry,
  expectedScope: { market: string; productLine: string }
): DiagnosisClaimMappingValidation {
  if (!isTrustedEvidenceRegistry(evidenceRegistry)) return invalid(["evidence_registry_invalid"]);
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

  const claims = new Map(evidenceRegistry.claims.map((claim) => [claim.claimId, claim]));
  const conflictedClaims = new Set(evidenceRegistry.conflicts
    .filter((conflict) => conflict.status === "open" || conflict.status === "unresolved")
    .flatMap((conflict) => conflict.claimIds));
  const mappingIds: string[] = [];
  const reasons: string[] = [];

  for (const raw of mappings) {
    if (!isRecord(raw)) {
      reasons.push("mapping_not_object");
      continue;
    }
    if (Object.keys(raw).some((key) => !mappingKeys.has(key)) ||
        [...mappingKeys].some((key) => !Object.hasOwn(raw, key))) {
      reasons.push("invalid_mapping_shape");
      continue;
    }
    const {
      mappingId, brand, market, productLine, serviceType,
      requiredDiagnosisFields, requiredClaimIds, status, reviewStatus, executionStatus
    } = raw;

    if (typeof mappingId !== "string" || !/^D2C-[A-Z0-9-]+$/.test(mappingId)) {
      reasons.push("invalid_mapping_id");
    } else mappingIds.push(mappingId);

    if (brand !== "Elgon" || market !== expectedScope.market ||
        productLine !== expectedScope.productLine) reasons.push("mapping_scope_mismatch");

    if (typeof serviceType !== "string" ||
        !SERVICE_TYPES.some((candidate) => candidate === serviceType)) {
      reasons.push("unsupported_service_type");
    }

    if (!isUniqueStringArray(requiredDiagnosisFields) || requiredDiagnosisFields.length === 0 ||
        !requiredDiagnosisFields.every(isDiagnosisFieldPath)) {
      reasons.push("invalid_required_diagnosis_fields");
    }

    if (!isUniqueStringArray(requiredClaimIds) || requiredClaimIds.length === 0) {
      reasons.push("invalid_required_claim_ids");
    } else {
      for (const claimId of requiredClaimIds) {
        const claim = claims.get(claimId);
        if (!claim) {
          reasons.push("claim_not_registered");
          continue;
        }
        if (claim.scope.brand !== "Elgon" || claim.scope.market !== expectedScope.market ||
            claim.scope.productLine !== expectedScope.productLine) reasons.push("claim_scope_mismatch");
        if (claim.executionStatus !== "not_executable") reasons.push("claim_execution_boundary_violated");
        if (conflictedClaims.has(claimId)) reasons.push("claim_has_unresolved_conflict");
        reasons.push(...findClaimProvenanceGaps(claim, evidenceRegistry.sources));
      }
    }

    if (status !== "proposed" || reviewStatus !== "not_reviewed" ||
        executionStatus !== "not_executable") {
      reasons.push("mapping_requires_separate_review_workflow");
    }
  }

  if (new Set(mappingIds).size !== mappingIds.length) reasons.push("duplicate_mapping_id");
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
