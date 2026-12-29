import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import type { LearningQualityReviewDecision } from "./learning-quality-review-contracts.js";
import { authenticate } from "./request-auth.js";
import {
  caseIdPattern, fingerprint, readIdempotencyKey, readJsonObject, tenantIdPattern
} from "./request-validation.js";

function isDecision(value: unknown): value is LearningQualityReviewDecision {
  return value === "approved" || value === "blocked";
}

export function registerLearningQualityReviewRoutes(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.post(
    "/v1/tenants/:tenantId/cases/:caseId/learning-quality-review",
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
      const reviewVersion = dependencies.learningQualityReviewVersion;
      if (!dependencies.casesEnabled || !dependencies.learningQualityReviewEnabled || !reviewVersion) {
        return context.json({ error: "learning_quality_review_disabled" }, 503);
      }

      const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
      if (!idempotencyKey) {
        return context.json({ error: "idempotency_key_required" }, 400);
      }
      const body = await readJsonObject(context.req.raw);
      if (!body || Object.keys(body).length !== 1 || !isDecision(body.decision)) {
        return context.json({ error: "invalid_learning_quality_review" }, 400);
      }

      try {
        const result = await dependencies.recordCaseLearningQualityReview(
          principal.subject, tenantId, caseId, body.decision, reviewVersion,
          idempotencyKey, fingerprint({
            action: "case_learning_quality_review",
            tenantId,
            caseId,
            decision: body.decision,
            reviewVersion
          })
        );
        if (result === "not_found") return context.json({ error: "case_not_found" }, 404);
        if (result === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
        return context.json(
          { status: result === "created" ? "recorded" : "already_recorded" },
          result === "created" ? 201 : 200
        );
      } catch {
        return context.json({ error: "temporarily_unavailable" }, 503);
      }
    }
  );
}
