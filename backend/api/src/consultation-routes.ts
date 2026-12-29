import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { buildConsultationInput, parseConsultationCreateInput } from "./consultation-validation.js";
import { fingerprint, readIdempotencyKey, readJsonObject, tenantIdPattern, caseIdPattern } from "./request-validation.js";

export function registerConsultationRoutes(app: Hono, dependencies: ApiDependencies): void {
  app.post("/v1/tenants/:tenantId/consultations", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) return context.json({ error: "invalid_tenant_id" }, 400);
    if (!dependencies.consultationsEnabled || !dependencies.consultationConsentPolicyVersion) {
      return context.json({ error: "consultations_disabled" }, 503);
    }
    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const parsed = parseConsultationCreateInput(body);
    if (!parsed) return context.json({ error: "invalid_consultation" }, 400);

    try {
      const membership = await dependencies.resolveTenantMembership(principal.subject, tenantId);
      if (!membership) return context.json({ error: "tenant_not_found" }, 404);
      if (membership.role === "viewer") return context.json({ error: "staff_role_required" }, 403);
      const catalogContext = await dependencies.resolveTenantCatalogContext(principal.subject, tenantId);
      if (!catalogContext || (catalogContext.marketCode !== "IT" && catalogContext.marketCode !== "JO")) {
        return context.json({ error: "consultation_market_unavailable" }, 409);
      }
      const input = buildConsultationInput(
        parsed.clientRef, parsed.diagnosis, catalogContext.marketCode, parsed.secondaryLearningConsent
      );
      const requestFingerprint = fingerprint({
        action: "create_consultation",
        input,
        consentPolicyVersion: dependencies.consultationConsentPolicyVersion
      });
      const result = await dependencies.createConsultationCase(
        principal.subject, tenantId, input, idempotencyKey,
        requestFingerprint, dependencies.consultationConsentPolicyVersion
      );
      if (result.kind === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
      return context.json(
        { consultation: result.consultation, status: result.kind === "created" ? "created" : "replayed",
          formulaGenerationAllowed: false, chemicalExecutionAllowed: false },
        result.kind === "created" ? 201 : 200
      );
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.get("/v1/tenants/:tenantId/consultations/:consultationId", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    const consultationId = context.req.param("consultationId");
    if (!tenantIdPattern.test(tenantId) || !caseIdPattern.test(consultationId)) {
      return context.json({ error: "invalid_resource_id" }, 400);
    }
    if (!dependencies.consultationsEnabled || !dependencies.consultationConsentPolicyVersion) {
      return context.json({ error: "consultations_disabled" }, 503);
    }
    try {
      const consultation = await dependencies.getConsultationCase(
        principal.subject, tenantId, consultationId
      );
      return consultation
        ? context.json({ consultation, formulaGenerationAllowed: false, chemicalExecutionAllowed: false })
        : context.json({ error: "consultation_not_found" }, 404);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
