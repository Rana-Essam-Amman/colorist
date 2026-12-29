import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import {
  caseIdPattern, fingerprint, readIdempotencyKey, readJsonObject, tenantIdPattern
} from "./request-validation.js";
import {
  parseFormulaRequestInput, parseFormulaRequestOutcome
} from "./formula-request-validation.js";

export function registerFormulaRequestRoutes(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.get("/v1/tenants/:tenantId/formula-requests/pending", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }
    if (!dependencies.formulaRequestsEnabled) {
      return context.json({ error: "formula_requests_disabled" }, 503);
    }
    try {
      const request = await dependencies.getPendingFormulaRequest(
        principal.subject, tenantId
      );
      return context.json({
        request,
        formulaGenerationAllowed: false,
        chemicalExecutionAllowed: false
      });
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.post("/v1/tenants/:tenantId/formula-requests", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }
    if (!dependencies.formulaRequestsEnabled ||
        !dependencies.formulaCatalogVersion || !dependencies.formulaRuleSetVersion) {
      return context.json({ error: "formula_requests_disabled" }, 503);
    }
    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const input = parseFormulaRequestInput(body);
    if (!input) return context.json({ error: "invalid_formula_request" }, 400);

    try {
      const result = await dependencies.createFormulaRequest(
        principal.subject,
        tenantId,
        input,
        dependencies.formulaCatalogVersion,
        dependencies.formulaRuleSetVersion,
        idempotencyKey,
        fingerprint({ action: "create_formula_request", input })
      );
      if (result.kind === "conflict") {
        return context.json({ error: "idempotency_conflict" }, 409);
      }
      if (result.kind === "locked") {
        return context.json({
          error: "formula_request_outcome_required",
          pendingRequestId: result.request.id
        }, 409);
      }
      return context.json({
        request: result.request,
        status: result.kind === "created" ? "pending_outcome" : "request_replayed",
        formulaGenerationAllowed: false,
        chemicalExecutionAllowed: false
      }, result.kind === "created" ? 201 : 200);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.post("/v1/tenants/:tenantId/formula-requests/:requestId/outcome", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    const requestId = context.req.param("requestId");
    if (!tenantIdPattern.test(tenantId) || !caseIdPattern.test(requestId)) {
      return context.json({ error: "invalid_resource_id" }, 400);
    }
    if (!dependencies.formulaRequestsEnabled) {
      return context.json({ error: "formula_requests_disabled" }, 503);
    }
    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const input = parseFormulaRequestOutcome(body);
    if (!input) return context.json({ error: "invalid_formula_request_outcome" }, 400);

    try {
      const result = await dependencies.recordFormulaRequestOutcome(
        principal.subject,
        tenantId,
        requestId,
        input,
        idempotencyKey,
        fingerprint({ action: "record_formula_request_outcome", requestId, input })
      );
      if (result === "not_found") return context.json({ error: "formula_request_not_found" }, 404);
      if (result === "conflict") return context.json({ error: "formula_request_outcome_conflict" }, 409);
      return context.json({
        status: result === "created"
          ? input.disposition === "applied" ? "outcome_recorded" : "not_applied_recorded"
          : "already_recorded",
        lockReleased: true
      }, result === "created" ? 201 : 200);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
