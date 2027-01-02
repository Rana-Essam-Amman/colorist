import { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { registerAuthRoutes } from "./auth-routes.js";
import { registerCaseRoutes } from "./case-routes.js";
import { registerClientRoutes } from "./client-routes.js";
import { registerRetentionRoutes } from "./retention-routes.js";
import { registerLearningGovernanceRoutes } from "./learning-governance-routes.js";
import { registerLearningQualityReviewRoutes } from "./learning-quality-review-routes.js";
import { registerLearningIngestionRoutes } from "./learning-ingestion-routes.js";
import { registerLearningInsightRoutes } from "./learning-insight-routes.js";
import { registerFormulaRequestRoutes } from "./formula-request-routes.js";
import { registerDiagnosisDecisionRoutes } from "./diagnosis-decision-routes.js";
import { registerTenantCatalogContextRoutes } from "./tenant-catalog-context-routes.js";
import { registerConsultationRoutes } from "./consultation-routes.js";
import { registerEvidenceArtifactTranscriptionRoutes } from "./evidence-artifact-transcription-routes.js";
import { registerEvidenceArtifactTranscriptionReviewRoutes } from "./evidence-artifact-transcription-review-routes.js";
import { registerShadowCaseRoutes } from "./shadow-case-routes.js";

export function createApi(dependencies: ApiDependencies) {
  const app = new Hono();

  app.use("*", async (context, next) => {
    const origin = context.req.header("Origin");
    if (origin) {
      if (!dependencies.allowedOrigins.includes(origin)) {
        return context.json({ error: "origin_not_allowed" }, 403);
      }
      context.header("Access-Control-Allow-Origin", origin);
      context.header("Vary", "Origin");
      context.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      context.header("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key");
      context.header("Access-Control-Max-Age", "600");
    }
    if (context.req.method === "OPTIONS") return context.body(null, 204);
    await next();
  });

  registerAuthRoutes(app, dependencies);
  registerCaseRoutes(app, dependencies);
  registerClientRoutes(app, dependencies);
  registerRetentionRoutes(app, dependencies);
  registerLearningGovernanceRoutes(app, dependencies);
  registerLearningQualityReviewRoutes(app, dependencies);
  registerLearningIngestionRoutes(app, dependencies);
  registerLearningInsightRoutes(app, dependencies);
  registerFormulaRequestRoutes(app, dependencies);
  registerDiagnosisDecisionRoutes(app, dependencies);
  registerTenantCatalogContextRoutes(app, dependencies);
  registerConsultationRoutes(app, dependencies);
  registerEvidenceArtifactTranscriptionRoutes(app, dependencies);
  registerEvidenceArtifactTranscriptionReviewRoutes(app, dependencies);
  registerShadowCaseRoutes(app, dependencies);

  app.notFound((context) => context.json({ error: "not_found" }, 404));
  app.onError((error, context) => {
    console.error("colorist_api_unhandled_error", error.name);
    return context.json({ error: "internal_error" }, 500);
  });
  return app;
}
