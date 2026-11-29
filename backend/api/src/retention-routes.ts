import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import {
  caseIdPattern, fingerprint, readIdempotencyKey, tenantIdPattern
} from "./request-validation.js";

export function registerRetentionRoutes(app: Hono, dependencies: ApiDependencies): void {
  app.post("/v1/tenants/:tenantId/cases/:caseId/retention-deletion", async (context) => {
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);

    const tenantId = context.req.param("tenantId");
    const caseId = context.req.param("caseId");
    if (!tenantIdPattern.test(tenantId) || !caseIdPattern.test(caseId)) {
      return context.json({ error: "invalid_resource_id" }, 400);
    }
    if (!dependencies.retentionDeletionEnabled) {
      return context.json({ error: "retention_deletion_disabled" }, 503);
    }

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);

    try {
      const result = await dependencies.deleteServiceCaseForRetention(
        principal.subject,
        tenantId,
        caseId,
        idempotencyKey,
        fingerprint({ action: "revoke_salon_record_and_delete", caseId, tenantId })
      );
      context.header("Cache-Control", "no-store");
      if (result === "conflict") {
        return context.json({ error: "idempotency_conflict" }, 409);
      }
      if (result === "not_found") {
        return context.json({ error: "case_not_found" }, 404);
      }
      return context.json({
        status: result === "deleted" ? "deleted" : "already_deleted",
        consent: { scope: "salon_record", decision: "revoked" }
      }, result === "deleted" ? 200 : 200);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
