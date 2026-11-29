import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { parseServiceCaseCursor } from "./case-list.js";
import {
  caseIdPattern, fingerprint, parseCaseInput, parseConsentDecision,
  readIdempotencyKey, readJsonObject, tenantIdPattern
} from "./request-validation.js";

export function registerCaseRoutes(app: Hono, dependencies: ApiDependencies): void {
  app.get("/v1/tenants/:tenantId/cases", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) return context.json({ error: "invalid_tenant_id" }, 400);
    const policyVersion = dependencies.consentPolicyVersion;
    if (!dependencies.casesEnabled || !policyVersion) {
      return context.json({ error: "case_storage_disabled" }, 503);
    }

    const rawLimit = context.req.query("limit");
    const limit = rawLimit === undefined ? 20 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return context.json({ error: "invalid_page_size" }, 400);
    }
    const rawCursor = context.req.query("cursor");
    const cursor = rawCursor === undefined ? null : parseServiceCaseCursor(rawCursor);
    if (rawCursor !== undefined && !cursor) {
      return context.json({ error: "invalid_page_cursor" }, 400);
    }

    try {
      const result = await dependencies.listServiceCases(principal.subject, tenantId, limit, cursor);
      context.header("Cache-Control", "no-store");
      return context.json(result);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.post("/v1/tenants/:tenantId/cases", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) return context.json({ error: "invalid_tenant_id" }, 400);
    const policyVersion = dependencies.consentPolicyVersion;
    if (!dependencies.casesEnabled || !policyVersion) {
      return context.json({ error: "case_storage_disabled" }, 503);
    }

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const input = parseCaseInput(body);
    if (!input) return context.json({ error: "invalid_service_case" }, 400);

    try {
      const result = await dependencies.createServiceCase(
        principal.subject, tenantId, input, idempotencyKey, fingerprint(input),
        policyVersion
      );
      context.header("Cache-Control", "no-store");
      if (result.kind === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
      if (result.kind === "retired") return context.json({ error: "case_retention_deleted" }, 410);
      if (!result.record) return context.json({ error: "temporarily_unavailable" }, 503);
      return context.json({ case: result.record }, result.kind === "created" ? 201 : 200);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.get("/v1/tenants/:tenantId/cases/:caseId", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    const caseId = context.req.param("caseId");
    if (!tenantIdPattern.test(tenantId) || !caseIdPattern.test(caseId)) {
      return context.json({ error: "invalid_resource_id" }, 400);
    }
    const policyVersion = dependencies.consentPolicyVersion;
    if (!dependencies.casesEnabled || !policyVersion) {
      return context.json({ error: "case_storage_disabled" }, 503);
    }
    try {
      const record = await dependencies.getServiceCase(principal.subject, tenantId, caseId);
      context.header("Cache-Control", "no-store");
      return record ? context.json({ case: record }) : context.json({ error: "case_not_found" }, 404);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.post("/v1/tenants/:tenantId/cases/:caseId/consents", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    const caseId = context.req.param("caseId");
    if (!tenantIdPattern.test(tenantId) || !caseIdPattern.test(caseId)) {
      return context.json({ error: "invalid_resource_id" }, 400);
    }
    const policyVersion = dependencies.consentPolicyVersion;
    if (!dependencies.casesEnabled || !policyVersion) {
      return context.json({ error: "case_storage_disabled" }, 503);
    }

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const decision = parseConsentDecision(body);
    if (!decision) return context.json({ error: "invalid_consent_decision" }, 400);
    if (decision.scope === "salon_record" && decision.decision === "revoked") {
      return context.json({ error: "salon_record_revocation_requires_retention_endpoint" }, 409);
    }

    try {
      const result = await dependencies.appendConsentEvent(
        principal.subject, tenantId, caseId, decision, idempotencyKey,
        fingerprint({ caseId, decision }), policyVersion
      );
      context.header("Cache-Control", "no-store");
      if (result === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
      return context.json(
        { status: result === "created" ? "recorded" : "already_recorded" },
        result === "created" ? 201 : 200
      );
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
