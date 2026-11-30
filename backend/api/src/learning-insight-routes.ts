import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";

export function registerLearningInsightRoutes(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.get("/v1/learning/insights", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    if (dependencies.learningInsightsEnabled !== true || !dependencies.readGlobalLearningInsights) {
      return context.json({ error: "learning_insights_disabled" }, 503);
    }

    try {
      const memberships = await dependencies.resolveMemberships(principal.subject);
      if (memberships.length === 0) {
        return context.json({ error: "membership_required" }, 403);
      }
      const insights = await dependencies.readGlobalLearningInsights();
      return context.json({
        evidenceType: "descriptive_only",
        minimumCohortSize: 20,
        qualityStatus: "accepted_contributions_only",
        uncertainty: "not_estimated_in_v1",
        limitations: [
          "Observed associations are not causal proof or manufacturer instructions.",
          "Rare outcome categories are suppressed; cohort thresholds do not guarantee anonymity.",
          "Professional review remains required; no formula or chemical execution is authorized."
        ],
        insights
      });
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
