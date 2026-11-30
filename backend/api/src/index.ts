import { env } from "node:process";
import { attachDatabasePool } from "@neon/functions";
import { Pool } from "pg";
import { createApi } from "./app.js";
import { createNeonAuthVerifier } from "./auth.js";
import { resolveMemberships, resolveTenantMembership } from "./database.js";
import { createServiceCase } from "./case-write.js";
import { getServiceCase } from "./case-read.js";
import { listServiceCases } from "./case-list.js";
import { listTenantClients } from "./client-list.js";
import { listClientServiceCases } from "./client-case-list.js";
import { appendConsentEvent } from "./consent-write.js";
import { deleteServiceCaseForRetention } from "./retention-deletion.js";
import { readTenantLearningGovernance } from "./learning-governance-read.js";
import {
  recordTenantLearningParticipation, recordTenantLearningJurisdiction
} from "./learning-governance-write.js";
import { recordCaseLearningQualityReview } from "./learning-quality-review-write.js";
import { parseLearningQualityReviewVersion, parseServiceCatalogVersions } from "./catalog-config.js";
import { ingestServiceCase } from "./learning-ingestion-write.js";
import { readGlobalLearningInsights } from "./learning-insights-read.js";

const databaseUrl = env.COLORIST_API_DATABASE_URL;
const jwksUrl = env.NEON_AUTH_JWKS_URL;
const authBaseUrl = env.NEON_AUTH_BASE_URL;

if (!databaseUrl || !jwksUrl || !authBaseUrl) {
  throw new Error("Colorist API configuration is incomplete");
}

const issuer = new URL(authBaseUrl).origin;
const pool = new Pool({
  connectionString: databaseUrl,
  max: 5,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000
});
attachDatabasePool(pool);

const allowedOrigins = (env.COLORIST_ALLOWED_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

const configuredPolicyVersion = env.COLORIST_CONSENT_POLICY_VERSION?.trim() || "";
const consentPolicyVersion = /^[A-Za-z0-9._:-]{1,80}$/.test(configuredPolicyVersion)
  ? configuredPolicyVersion
  : null;
const casesEnabled =
  env.COLORIST_CASES_ENABLED === "true" && consentPolicyVersion !== null;
const retentionDeletionEnabled =
  env.COLORIST_RETENTION_DELETION_ENABLED === "true";
const serviceCatalogVersions = parseServiceCatalogVersions(
  env.COLORIST_SERVICE_CATALOG_VERSIONS
);
const learningQualityReviewVersion = parseLearningQualityReviewVersion(
  env.COLORIST_LEARNING_QUALITY_REVIEW_VERSION
);
const learningQualityReviewEnabled =
  env.COLORIST_LEARNING_QUALITY_REVIEW_ENABLED === "true" &&
  learningQualityReviewVersion !== null;
const configuredLearningIngestionPolicyVersion =
  env.COLORIST_LEARNING_INGESTION_POLICY_VERSION?.trim() || "";
const learningIngestionPolicyVersion = /^[A-Za-z0-9._:-]{1,80}$/.test(configuredLearningIngestionPolicyVersion)
  ? configuredLearningIngestionPolicyVersion
  : null;
const learningIngestionEnabled =
  env.COLORIST_LEARNING_INGESTION_ENABLED === "true" &&
  learningIngestionPolicyVersion !== null;

const learningGovernanceEnabled =
  env.COLORIST_LEARNING_GOVERNANCE_ENABLED === "true";
const learningInsightsEnabled = env.COLORIST_LEARNING_INSIGHTS_ENABLED === "true";
const configuredLearningAgreementVersion =
  env.COLORIST_LEARNING_PARTICIPATION_AGREEMENT_VERSION?.trim() || "";
const learningParticipationAgreementVersion =
  /^[A-Za-z0-9._:-]{1,80}$/.test(configuredLearningAgreementVersion)
    ? configuredLearningAgreementVersion
    : null;

const app = createApi({
  verifyAccessToken: createNeonAuthVerifier(jwksUrl, issuer),
  resolveMemberships: (subject) => resolveMemberships(pool, subject),
  resolveTenantMembership: (subject, tenantId) =>
    resolveTenantMembership(pool, subject, tenantId),
  createServiceCase: (subject, tenantId, input, catalogVersion, key, fingerprint, policyVersion) =>
    createServiceCase(pool, subject, tenantId, input, catalogVersion, key, fingerprint, policyVersion),
  getServiceCase: (subject, tenantId, caseId) =>
    getServiceCase(pool, subject, tenantId, caseId),
  listServiceCases: (subject, tenantId, limit, cursor) =>
    listServiceCases(pool, subject, tenantId, limit, cursor),
  listTenantClients: (subject, tenantId, limit, cursor) =>
    listTenantClients(pool, subject, tenantId, limit, cursor),
  listClientServiceCases: (subject, tenantId, clientRef, limit, cursor) =>
    listClientServiceCases(pool, subject, tenantId, clientRef, limit, cursor),
  appendConsentEvent: (subject, tenantId, caseId, decision, key, fingerprint, policyVersion) =>
    appendConsentEvent(pool, subject, tenantId, caseId, decision, key, fingerprint, policyVersion),
  deleteServiceCaseForRetention: (subject, tenantId, caseId, key, fingerprint) =>
    deleteServiceCaseForRetention(pool, subject, tenantId, caseId, key, fingerprint),
  readTenantLearningGovernance: (subject, tenantId) =>
    readTenantLearningGovernance(pool, subject, tenantId),
  recordTenantLearningParticipation: (subject, tenantId, decision, version, key, fingerprint) =>
    recordTenantLearningParticipation(pool, subject, tenantId, decision, version, key, fingerprint),
  recordTenantLearningJurisdiction: (subject, tenantId, code, key, fingerprint) =>
    recordTenantLearningJurisdiction(pool, subject, tenantId, code, key, fingerprint),
  recordCaseLearningQualityReview: (subject, tenantId, caseId, decision, version, key, fingerprint) =>
    recordCaseLearningQualityReview(pool, subject, tenantId, caseId, decision, version, key, fingerprint),
  ingestServiceCase: (subject, tenantId, caseId, key, fingerprint, policyVersion) =>
    ingestServiceCase(pool, subject, tenantId, caseId, key, fingerprint, policyVersion),
  readGlobalLearningInsights: () => readGlobalLearningInsights(pool),
  learningInsightsEnabled,
  serviceCatalogVersions,
  learningQualityReviewEnabled,
  learningQualityReviewVersion,
  learningIngestionEnabled,
  learningIngestionPolicyVersion,
  casesEnabled,
  retentionDeletionEnabled,
  learningGovernanceEnabled,
  learningParticipationAgreementVersion,
  consentPolicyVersion,
  checkDatabase: async () => {
    await pool.query("SELECT 1");
  },
  allowedOrigins
});

export default app;
