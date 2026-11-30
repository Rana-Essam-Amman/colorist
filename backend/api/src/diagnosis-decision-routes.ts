import type { Hono } from "hono";
import { evaluateDiagnosisDecision } from "../../../src/domain/diagnosis/diagnosis-decision.js";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { tenantIdPattern } from "./request-validation.js";
import { parseClientDiagnosis } from "./diagnosis-decision-validation.js";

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

      const body: unknown = await context.req.json();
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return context.json({ error: "invalid_request_body" }, 400);
      }
      const record = body as Record<string, unknown>;
      if (Object.keys(record).length !== 1 || !Object.hasOwn(record, "diagnosis")) {
        return context.json({ error: "invalid_diagnosis_decision_request" }, 400);
      }
      const diagnosis = parseClientDiagnosis(record.diagnosis);
      if (!diagnosis) return context.json({ error: "invalid_diagnosis" }, 400);

      const asOfDate = new Date().toISOString().slice(0, 10);
      const decision = evaluateDiagnosisDecision(diagnosis, {
        asOfDate,
        evidenceStatus: "not_resolved"
      });
      return context.json({
        assessmentDate: asOfDate,
        evidenceResolution: "unavailable",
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
