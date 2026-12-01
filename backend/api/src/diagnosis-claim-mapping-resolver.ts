import type { ClientDiagnosis } from "../../../src/domain/diagnosis/client-diagnosis-types.js";
import type { EvidenceRegistry } from "./evidence-registry-validation.js";
import { validateDiagnosisClaimMappingRegistry } from "./diagnosis-claim-mapping-validation.js";

export type DiagnosisClaimMappingResolutionStatus =
  | "scope_unavailable"
  | "invalid_registry"
  | "not_configured"
  | "no_service_match"
  | "ambiguous_proposals"
  | "proposal_pending_review";

export interface DiagnosisClaimMappingResolution {
  status: DiagnosisClaimMappingResolutionStatus;
  reasonCodes: string[];
  matchingProposalCount: number;
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

function result(
  status: DiagnosisClaimMappingResolutionStatus,
  reasonCodes: string[],
  matchingProposalCount = 0
): DiagnosisClaimMappingResolution {
  return {
    status, reasonCodes, matchingProposalCount,
    formulaGenerationAllowed: false, chemicalExecutionAllowed: false
  };
}

function hasMappingRecords(value: unknown): value is {
  mappings: Array<{ serviceType: string }>;
} {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const mappings = (value as Record<string, unknown>).mappings;
  return Array.isArray(mappings) && mappings.every((mapping) =>
    typeof mapping === "object" && mapping !== null && !Array.isArray(mapping) &&
    typeof (mapping as Record<string, unknown>).serviceType === "string"
  );
}

/** Selects an exact-scope service proposal without promoting it to approved evidence. */
export function resolveDiagnosisClaimMapping(
  diagnosis: ClientDiagnosis,
  mappingRegistry: unknown,
  evidenceRegistry: EvidenceRegistry,
  expectedScope: { market: string; productLine: string } | null
): DiagnosisClaimMappingResolution {
  if (!expectedScope || !expectedScope.market.trim() || !expectedScope.productLine.trim()) {
    return result("scope_unavailable", ["server_resolved_catalog_scope_unavailable"]);
  }

  const validation = validateDiagnosisClaimMappingRegistry(
    mappingRegistry, evidenceRegistry, expectedScope
  );
  if (validation.status === "invalid_registry") {
    return result("invalid_registry", validation.reasonCodes);
  }
  if (validation.status === "valid_empty_registry") {
    return result("not_configured", validation.reasonCodes);
  }
  if (!hasMappingRecords(mappingRegistry)) {
    return result("invalid_registry", ["mapping_registry_shape_changed_after_validation"]);
  }
  if (!diagnosis.service) {
    return result("no_service_match", ["diagnosis_service_missing"]);
  }

  const matching = mappingRegistry.mappings.filter((mapping) =>
    mapping.serviceType === diagnosis.service
  );
  if (matching.length === 0) {
    return result("no_service_match", ["no_mapping_proposal_for_diagnosis_service"]);
  }
  if (matching.length > 1) {
    return result("ambiguous_proposals", ["multiple_mapping_proposals_match_service"], matching.length);
  }
  return result("proposal_pending_review", ["mapping_proposal_is_not_approved_or_resolvable"], 1);
}
