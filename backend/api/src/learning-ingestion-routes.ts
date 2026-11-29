import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import {
  caseIdPattern, fingerprint, readIdempotencyKey, tenantIdPattern
} from "./request-validation.js";

export function registerLearningIngestionRoutes(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.post(
    "/v1/tenants/:tenantId/cases/:caseId/learning-ingestion",
    async (context) => {
      context.header("Cache-Control", "no-store");
      const principal = await authenticate(
        context.req.header("Authorization"), dependencies.verifyAccessToken
      );
      if (!principal) return context.json({ error: "unauthorized" }, 401);

      const tenantId = context.req.param("tenantId");
      const caseId = context.req.param("caseId");
      if (!tenantIdPattern.test(tenantId) || !caseIdPattern.test(caseId)) {
        return context.json({ error: "invalid_resource_id" }, 400);
      }
      if (context.req.raw.body !== null) {
        return context.json({ error: "request_body_not_allowed" }, 400);
      }
      if (!dependencies.casesEnabled ||
          !dependencies.learningGovernanceEnabled ||
          !dependencies.learningQualityReviewEnabled ||
          !dependencies.learningIngestionEnabled ||
          !dependencies.learningIngestionPolicyVersion) {
        return context.json({ error: "learning_ingestion_disabled" }, 503);
      }

      const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
      if (!idempotencyKey) {
        return context.json({ error: "idempotency_key_required" }, 400);
      }

      try {
        const result = await dependencies.ingestServiceCase(
          principal.subject, tenantId, caseId, idempotencyKey,
          fingerprint({
            action: "trusted_case_learning_ingestion",
            tenantId,
            caseId,
            policyVersion: dependencies.learningIngestionPolicyVersion
          }),
          dependencies.learningIngestionPolicyVersion
        );
        if (result === "not_found") return context.json({ error: "case_not_found" }, 404);
        if (result === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
        if (result === "already_processed") {
          return context.json({ error: "case_already_processed" }, 409);
        }
        if (result === "accepted") return context.json({ status: "accepted" }, 201);
        if (result === "withheld") return context.json({ status: "withheld" }, 200);
        if (result === "awaiting_review") return context.json({ status: "awaiting_quality_review" }, 200);
        if (result === "replayed_withdrawn") return context.json({ status: "withdrawn" }, 200);
        if (result === "replayed_withheld") return context.json({ status: "already_withheld" }, 200);
        return context.json({ status: "already_accepted" }, 200);
      } catch {
        return context.json({ error: "temporarily_unavailable" }, 503);
      }
    }
  );
}
