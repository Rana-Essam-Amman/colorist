import type { Hono } from "hono";
import { evaluateDiagnosisDecision } from "../../../src/domain/diagnosis/diagnosis-decision.js";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { readJsonObject, tenantIdPattern } from "./request-validation.js";
import { parseClientDiagnosis } from "./diagnosis-decision-validation.js";
import mappingRegistry from "../../../data/elgon/evidence/diagnosis-claim-mappings.json" with { type: "json" };
import evidenceRegistryData from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import type { EvidenceRegistry } from "./evidence-registry-validation.js";
import { canonicalProductLineIds } from "./evidence-scope-readiness-contracts.js";
import { resolveDiagnosisClaimMapping } from "./diagnosis-claim-mapping-resolver.js";

const evidenceRegistry: EvidenceRegistry = evidenceRegistryData;

export function registerDiagnosisDecisionRoutes(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.post("/v1/tenants/:tenantId/diagnosis-decisions/preview", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);

    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }

    try {
      const membership = await dependencies.resolveTenantMembership(principal.subject, tenantId);
      if (!membership || !["owner", "admin", "colorist", "assistant"].includes(membership.role)) {
        return context.json({ error: "tenant_not_found" }, 404);
      }

      const record = await readJsonObject(context.req.raw);
      if (!record) return context.json({ error: "invalid_request_body" }, 400);
      if (Object.keys(record).length !== 1 || !Object.hasOwn(record, "diagnosis")) {
        return context.json({ error: "invalid_diagnosis_decision_request" }, 400);
      }
      const diagnosis = parseClientDiagnosis(record.diagnosis);
      if (!diagnosis) return context.json({ error: "invalid_diagnosis" }, 400);

      const asOfDateTime = new Date().toISOString();
      const asOfDate = asOfDateTime.slice(0, 10);
      const catalogContext = await dependencies.resolveTenantCatalogContext(
        principal.subject, tenantId
      );
      const evidenceResolution = dependencies.resolveEvidenceScopeReadiness
        ? await dependencies.resolveEvidenceScopeReadiness(catalogContext, asOfDateTime)
        : {
            status: "unavailable" as const,
            market: catalogContext?.marketCode ?? null,
            productLine: null,
            mappingBasis: catalogContext?.mappingBasis ?? null,
            evaluatedClaimCount: 0,
            verifiedClaimCount: 0,
            blockedClaimCount: 0,
            reviewerIdentityUnverifiedCount: 0,
            diagnosisClaimMapping: "not_configured" as const,
            formulaGenerationAllowed: false as const,
            chemicalExecutionAllowed: false as const
          };

      // Product-line readiness is not diagnosis-specific evidence. Keep the
      // decision unverified until a reviewed diagnosis-to-claim map exists.
      const productLine = catalogContext
        ? canonicalProductLineIds[catalogContext.productLineId] ?? null
        : null;
      const mappingScope = catalogContext &&
        (catalogContext.mappingBasis === "manufacturer_confirmation" ||
          catalogContext.mappingBasis === "regulatory_confirmation") &&
        productLine
        ? { market: catalogContext.marketCode, productLine }
        : null;
      const diagnosisClaimMapping = resolveDiagnosisClaimMapping(
        diagnosis, mappingRegistry, evidenceRegistry, mappingScope
      );

      const decision = evaluateDiagnosisDecision(diagnosis, {
        asOfDate,
        evidenceStatus: "not_resolved"
      });
      return context.json({
        assessmentDate: asOfDate,
        evidenceResolution,
        diagnosisClaimMapping,
        decision,
        persisted: false,
        formulaGenerationAllowed: false,
        chemicalExecutionAllowed: false
      });
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
