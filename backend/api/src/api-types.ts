import type { CaseConsentDecision, CreateServiceCaseInput, ServiceCaseSummary, StoredServiceCase } from "./case-contracts.js";
import type { ServiceCaseCursor } from "./case-list.js";
import type { ClientDirectoryPage } from "./client-list.js";
import type { ClientSummaryCursor } from "./client-cursor.js";
import type { TenantMembership } from "./database.js";
import type { TenantCatalogContext } from "./tenant-catalog-context-read.js";
import type { EvidenceScopeReadiness } from "./evidence-scope-readiness-contracts.js";
import type { VerifiedPrincipal } from "./auth.js";
import type { GovernanceWriteResult, LearningDecision, TenantLearningGovernance } from "./learning-governance-contracts.js";
import type { LearningQualityReviewDecision, LearningQualityReviewResult } from "./learning-quality-review-contracts.js";
import type { LearningIngestionResult } from "./learning-ingestion-contracts.js";
import type { GlobalLearningInsight } from "./learning-insights-contracts.js";
import type {
  CreateFormulaRequestInput, FormulaRequestCreateResult, FormulaRequestOutcomeStatus,
  FormulaRequestRecord, RecordFormulaRequestOutcomeInput
} from "./formula-request-contracts.js";
import type { ConsultationCaseRecord, ConsultationCreateResult, CreateConsultationCaseInput } from "./consultation-contracts.js";
import type { ArtifactTranscriptionInput, ArtifactTranscriptionResult } from "./evidence-artifact-transcription-write.js";
import type { ArtifactTranscriptionReviewInput, ArtifactTranscriptionReviewResult } from "./evidence-artifact-transcription-review-write.js";
import type { ShadowCaseEventType, ShadowCaseMetrics, ShadowCaseTimeline, ShadowCaseWriteResult } from "./shadow-case-contracts.js";

export interface ApiDependencies {
  createShadowCase(subject: string, tenantId: string, consultationId: string | null, payload: Record<string, unknown>, idempotencyKey: string, fingerprint: string): Promise<ShadowCaseWriteResult>;
  appendShadowCaseEvent(subject: string, tenantId: string, caseId: string, eventType: ShadowCaseEventType, schemaVersion: number, payload: Record<string, unknown>, idempotencyKey: string, fingerprint: string, replacesEventId: string | null): Promise<ShadowCaseWriteResult>;
  readShadowCase(subject: string, tenantId: string, caseId: string): Promise<ShadowCaseTimeline | null>;
  listShadowCases(subject: string, tenantId: string, limit: number): Promise<Array<{caseId: string; status: "ACTIVE" | "ABORTED"; createdAt: string; eventCount: number}>>;
  readShadowCaseMetrics(subject: string, tenantId: string): Promise<ShadowCaseMetrics>;
  identityIssuer: string;
  recordArtifactTranscriptionEvent(input: ArtifactTranscriptionInput): Promise<ArtifactTranscriptionResult>;
  recordArtifactTranscriptionReviewEvent?(input: ArtifactTranscriptionReviewInput): Promise<ArtifactTranscriptionReviewResult>;
  verifyAccessToken(token: string): Promise<VerifiedPrincipal>;
  resolveMemberships(subject: string): Promise<TenantMembership[]>;
  resolveTenantMembership(subject: string, tenantId: string): Promise<TenantMembership | null>;
  resolveTenantCatalogContext(subject: string, tenantId: string): Promise<TenantCatalogContext | null>;
  resolveEvidenceScopeReadiness?(
    catalogContext: TenantCatalogContext | null, asOfDateTime: string
  ): Promise<EvidenceScopeReadiness>;
  createServiceCase(
    subject: string, tenantId: string, input: CreateServiceCaseInput, catalogVersion: string,
    idempotencyKey: string, fingerprint: string, policyVersion: string
  ): Promise<{ kind: "created" | "replayed" | "conflict" | "retired"; record: StoredServiceCase | null }>;
  getServiceCase(subject: string, tenantId: string, caseId: string): Promise<StoredServiceCase | null>;
  listServiceCases(
    subject: string, tenantId: string, limit: number, cursor: ServiceCaseCursor | null
  ): Promise<{ cases: ServiceCaseSummary[]; nextCursor: string | null }>;
  listTenantClients(
    subject: string, tenantId: string, limit: number, cursor: ClientSummaryCursor | null
  ): Promise<ClientDirectoryPage>;
  listClientServiceCases(
    subject: string, tenantId: string, clientRef: string, limit: number, cursor: ServiceCaseCursor | null
  ): Promise<{ cases: ServiceCaseSummary[]; nextCursor: string | null }>;
  appendConsentEvent(
    subject: string, tenantId: string, caseId: string, decision: CaseConsentDecision,
    idempotencyKey: string, fingerprint: string, policyVersion: string
  ): Promise<"created" | "replayed" | "conflict">;
  deleteServiceCaseForRetention(
    subject: string, tenantId: string, caseId: string,
    idempotencyKey: string, fingerprint: string
  ): Promise<"deleted" | "replayed" | "already_deleted" | "conflict" | "not_found">;
  readTenantLearningGovernance(
    subject: string, tenantId: string
  ): Promise<TenantLearningGovernance | null>;
  recordTenantLearningParticipation(
    subject: string, tenantId: string, decision: LearningDecision,
    agreementVersion: string, idempotencyKey: string, fingerprint: string
  ): Promise<GovernanceWriteResult>;
  recordTenantLearningJurisdiction(
    subject: string, tenantId: string, jurisdictionCode: string | null,
    idempotencyKey: string, fingerprint: string
  ): Promise<GovernanceWriteResult>;
  ingestServiceCase(
    subject: string, tenantId: string, caseId: string, idempotencyKey: string,
    fingerprint: string, policyVersion: string
  ): Promise<LearningIngestionResult>;
  recordCaseLearningQualityReview(
    subject: string, tenantId: string, caseId: string, decision: LearningQualityReviewDecision,
    reviewVersion: string, idempotencyKey: string, fingerprint: string
  ): Promise<LearningQualityReviewResult>;
  createConsultationCase(
    subject: string, tenantId: string, input: CreateConsultationCaseInput,
    idempotencyKey: string, fingerprint: string, policyVersion: string
  ): Promise<ConsultationCreateResult>;
  getConsultationCase(
    subject: string, tenantId: string, consultationId: string
  ): Promise<ConsultationCaseRecord | null>;
  createFormulaRequest(
    subject: string, tenantId: string, input: CreateFormulaRequestInput,
    catalogVersion: string, ruleSetVersion: string,
    idempotencyKey: string, fingerprint: string
  ): Promise<FormulaRequestCreateResult>;
  getPendingFormulaRequest(subject: string, tenantId: string): Promise<FormulaRequestRecord | null>;
  recordFormulaRequestOutcome(
    subject: string, tenantId: string, requestId: string,
    input: RecordFormulaRequestOutcomeInput, idempotencyKey: string, fingerprint: string
  ): Promise<FormulaRequestOutcomeStatus>;
  readGlobalLearningInsights?(): Promise<GlobalLearningInsight[]>;
  serviceCatalogVersions: Readonly<Record<string, string>> | null;
  learningInsightsEnabled?: boolean;
  consultationsEnabled: boolean;
  consultationConsentPolicyVersion: string | null;
  formulaRequestsEnabled: boolean;
  formulaCatalogVersion: string | null;
  formulaRuleSetVersion: string | null;
  learningQualityReviewEnabled: boolean;
  learningQualityReviewVersion: string | null;
  learningIngestionEnabled: boolean;
  learningIngestionPolicyVersion: string | null;
  learningGovernanceEnabled: boolean;
  learningParticipationAgreementVersion: string | null;
  casesEnabled: boolean;
  retentionDeletionEnabled: boolean;
  consentPolicyVersion: string | null;
  checkDatabase(): Promise<void>;
  allowedOrigins: readonly string[];
}
