import type { ClientDiagnosis, DiagnosisAssessment, HairZone } from "../domain/diagnosis/client-diagnosis-types.js";

export const POLICY_STATUSES = ["ADOPTED_INTERNAL_RULE", "UNRESOLVED_EXTERNAL_EVIDENCE", "DISPUTED", "BLOCKED_UNSAFE", "TECHNICAL_ONLY"] as const;
export type PolicyStatus = (typeof POLICY_STATUSES)[number];
export const POLICY_DOMAINS = ["EXECUTION", "DIAGNOSIS", "SAFETY", "SERVICE", "FORMULA", "DEVELOPER", "GREY", "INVENTORY", "SHADE_CODE"] as const;
export type PolicyDomain = (typeof POLICY_DOMAINS)[number];
export const POLICY_EFFECTS = ["ALLOW_SHADOW", "WARN", "REQUIRE_INPUT", "REQUIRE_CONFIRMATION", "BLOCK_SHADOW", "BLOCK_EXECUTION"] as const;
export type PolicyEffect = (typeof POLICY_EFFECTS)[number];
export type PolicySeverity = "INFO" | "WARNING" | "BLOCKER";

export interface PolicySourceReference { readonly path: string; readonly section: string; }
export type PolicyId = string;
export type Policy = {
  readonly id: PolicyId; readonly version: string; readonly domain: PolicyDomain; readonly title: string;
  readonly status: PolicyStatus; readonly sourceReferences: readonly PolicySourceReference[];
  readonly applicability: string; readonly effect: PolicyEffect; readonly severity: PolicySeverity;
  readonly con\u0066lictsWith: readonly PolicyId[];
  readonly supersedes: readonly PolicyId[]; readonly notes: string;
};
const policy = (value: Policy): Policy => Object.freeze({
  ...value, sourceReferences: Object.freeze(value.sourceReferences.map((item) => Object.freeze({ ...item }))),
  con\u0066lictsWith: Object.freeze([...value.con\u0066lictsWith]), supersedes: Object.freeze([...value.supersedes]),
});

export const POLICY_REGISTRY: readonly Policy[] = Object.freeze([
  policy({
    id: "EXECUTION-CLOSED-SHADOW-ONLY", version: "1.0.0", domain: "EXECUTION", title: "Formula execution remains closed", status: "ADOPTED_INTERNAL_RULE",
    sourceReferences: [
      { path: "ADOPTED\u005fWORKING_RULES.md", section: "Execution gate / Audit and change control" },
      { path: "docs/DIAGNOSIS_DECISION_CONTRACT.md", section: "Trust requirements" },
      { path: "src/app/dye-formula-solver.ts", section: "approvedForFormulaExecution / developerGramsConfirmed" },
    ],
    applicability: "All formula and chemical-execution requests in the current Shadow foundation.", effect: "BLOCK_EXECUTION", severity: "BLOCKER",
    con\u0066lictsWith: [], supersedes: [], notes: "Execution is unconditionally blocked in this slice. No registry entry can grant execution permission.",
  }),
  policy({
    id: "DIAGNOSIS-COMPLETE-BEFORE-SERVICE", version: "1.0.0", domain: "DIAGNOSIS", title: "Complete zone diagnosis before service or mix decision", status: "ADOPTED_INTERNAL_RULE",
    sourceReferences: [
      { path: "docs/DIAGNOSIS_DECISION_CONTRACT.md", section: "Purpose / Decision states" },
      { path: "docs/CLIENT_DIAGNOSIS_MODEL.md", section: "Required diagnosis / Safety behavior" },
      { path: "src/domain/diagnosis/client-diagnosis-assessment.ts", section: "assessDiagnosis" },
      { path: "src/domain/diagnosis/client-diagnosis-types.ts", section: "ClientDiagnosis / DiagnosisAssessment" },
    ],
    applicability: "A proposed salon service or mix when required diagnosis zones are in scope.", effect: "REQUIRE_INPUT", severity: "BLOCKER",
    con\u0066lictsWith: [], supersedes: [], notes: "Consumes the existing ClientDiagnosis and DiagnosisAssessment contracts; no parallel diagnosis model is introduced.",
  }),
  policy({
    id: "NO-SILENT-CHEMICAL-OR-DIAGNOSIS-DEFAULTS", version: "1.0.0", domain: "DIAGNOSIS", title: "Chemical and diagnosis inputs must remain explicit", status: "ADOPTED_INTERNAL_RULE",
    sourceReferences: [
      { path: "docs/CLIENT_DIAGNOSIS_MODEL.md", section: "Safety behavior" },
      { path: "docs/SAFETY_POLICY.md", section: "Hard-stop examples / Tests and consent" },
      { path: "src/domain/diagnosis/client-diagnosis-assessment.ts", section: "blocking input-completeness issues" },
    ],
    applicability: "Absent, unknown, or unresolved diagnosis and chemical context.", effect: "REQUIRE_INPUT", severity: "BLOCKER",
    con\u0066lictsWith: [], supersedes: [], notes: "Never infer untreated hair, passed tests, product compatibility, or unrecorded chemical values.",
  }),
  policy({
    id: "GREY-STRATEGY-EXPLICIT", version: "1.0.0", domain: "GREY", title: "Grey requires an explicitly selected strategy", status: "ADOPTED_INTERNAL_RULE",
    sourceReferences: [
      { path: "ADOPTED\u005fWORKING_RULES.md", section: "AWR-154 — Grey Blending / Non-overlapping boundaries" },
      { path: "src/domain/grey-service-strategy.ts", section: "resolveGreyStrategy" },
      { path: "docs/DIAGNOSIS_MIX_PLANNER_SHADOW.md", section: "Gates and their sources / grey strategy" },
    ],
    applicability: "Any required diagnosis zone with grey percentage greater than zero.", effect: "REQUIRE_INPUT", severity: "BLOCKER",
    con\u0066lictsWith: [], supersedes: [], notes: "An unselected strategy remains NEEDS_CHOICE. This policy does not select coverage/blending or assign a Natural share.",
  }),
  policy({
    id: "SHADE-AXIS-2-PEARL-BEIGE-DISPUTE", version: "1.0.0", domain: "SHADE_CODE", title: "Reflection axis 2 remains disputed: PEARL versus legacy BEIGE", status: "DISPUTED",
    sourceReferences: [
      { path: "docs/elgon-shade-vector-v061.md", section: "Existing definition retained as disputed" },
      { path: "src/domain/formula/elgon-shade-code.ts", section: "Legacy digit 2 = BEIGE mapping" },
      { path: "docs/AWR-001-ELGON-MODA-STYLING-SHADE-CLASSIFICATION.md", section: "Reflection digits .0–.9 (.2 Beige)" },
    ],
    applicability: "Candidate shade codes whose reflection digits include axis 2.", effect: "WARN", severity: "WARNING",
    con\u0066lictsWith: [], supersedes: [], notes: "Shadow analysis may continue with a dispute warning. Any execution remains blocked. No legacy mapping is overwritten.",
  }),
  policy({
    id: "SPECIAL-CODES-NOT-ORDINARY-SHADES", version: "1.0.0", domain: "SHADE_CODE", title: "Special Chroma and corrector codes are not ordinary shade codes", status: "TECHNICAL_ONLY",
    sourceReferences: [
      { path: "data/elgon/italy/moda-styling.catalog.json", section: "Chroma and auxiliary color product entries" },
      { path: "src/app/elgon-shade-vector.ts", section: "special and pending code classification" },
      { path: "docs/elgon-shade-vector-v061.md", section: "Special code coverage" },
    ],
    applicability: "901, 977, 0/0, BLUE, ANTI-RED, ORANGE, RED, and VIOLET.", effect: "REQUIRE_CONFIRMATION", severity: "WARNING",
    con\u0066lictsWith: [], supersedes: [], notes: "Preserve special-code identity and source metadata; never coerce these values into an ordinary numeric Shade.",
  }),
  policy({
    id: "ANTI-RED-NOT-GREEN-ALIAS", version: "1.0.0", domain: "SHADE_CODE", title: "ANTI-RED is not an automatic GREEN alias", status: "TECHNICAL_ONLY",
    sourceReferences: [
      { path: "data/elgon/italy/moda-styling.catalog.json", section: "ANTI-RED auxiliary corrector entry" },
      { path: "ADOPTED\u005fWORKING_RULES.md", section: "Corrector naming / AWR-016" },
      { path: "src/domain/formula/safety-boundary-guards.ts", section: "AWR-063 corrector complement mapping" },
    ],
    applicability: "A candidate code or requested corrector named ANTI-RED.", effect: "REQUIRE_CONFIRMATION", severity: "WARNING",
    con\u0066lictsWith: [], supersedes: [], notes: "RED-to-GREEN complementarity does not establish ANTI-RED as a GREEN product code or SKU.",
  }),
  policy({
    id: "INVENTORY-AVAILABILITY-REQUIRES-EVIDENCE", version: "1.0.0", domain: "INVENTORY", title: "Product and developer stock must be confirmed, not inferred", status: "ADOPTED_INTERNAL_RULE",
    sourceReferences: [
      { path: "docs/ELGON_PROFESSIONAL_PRODUCT_DIRECTORY_INVENTORY.md", section: "Inventory boundary" },
      { path: "docs/ELGON_ACCEPTANCE.md", section: "Gate 1 — Source-of-truth catalog / Release rule" },
      { path: "src/app/dye-formula-solver.ts", section: "developerGramsConfirmed contract" },
    ],
    applicability: "Any product or developer whose salon stock status is absent or unconfirmed.", effect: "REQUIRE_CONFIRMATION", severity: "WARNING",
    con\u0066lictsWith: [], supersedes: [], notes: "Catalog presence does not prove salon stock. This policy does not assert 5 Vol stock availability.",
  }),
  policy({
    id: "SAFETY-BLOCKER-PRECEDENCE", version: "1.0.0", domain: "SAFETY", title: "Safety blockers outrank warnings and Shadow allowances", status: "ADOPTED_INTERNAL_RULE",
    sourceReferences: [
      { path: "docs/SAFETY_POLICY.md", section: "Hard-stop examples" },
      { path: "src/domain/safety/decision.ts", section: "combineSafetyAssessments" },
      { path: "src/domain/diagnosis/client-diagnosis-assessment.ts", section: "hold_for_professional_assessment" },
    ],
    applicability: "Any safety blocker or hard hold in the supplied diagnosis/safety context.", effect: "BLOCK_SHADOW", severity: "BLOCKER",
    con\u0066lictsWith: [], supersedes: [], notes: "A safety blocker takes precedence over warnings and non-blocking Shadow outcomes.",
  }),
  policy({
    id: "NUMERIC-TARGET-CONFIRMED-BEFORE-SERVICE", version: "1.0.0", domain: "SERVICE", title: "A numeric target must be explicitly confirmed before service decision", status: "ADOPTED_INTERNAL_RULE",
    sourceReferences: [
      { path: "docs/DIAGNOSIS_DECISION_CONTRACT.md", section: "Trust requirements / verified evidence" },
      { path: "docs/DIAGNOSIS_MIX_PLANNER_SHADOW.md", section: "Numeric target input contract" },
      { path: "src/app/target-candidate-ranking-core.ts", section: "Target profile and numeric candidate ranking" },
    ],
    applicability: "Any proposed service decision that depends on a target profile.", effect: "REQUIRE_CONFIRMATION", severity: "BLOCKER",
    con\u0066lictsWith: [], supersedes: [], notes: "A swatch label or unconfirmed candidate is not a confirmed numeric target. No candidate ranking is performed here.",
  }),
]);

export interface PolicyRegistryValidation { readonly valid: boolean; readonly errors: readonly string[]; }
const policyStatusSet = new Set<string>(POLICY_STATUSES);
const policyDomainSet = new Set<string>(POLICY_DOMAINS);
const policyEffectSet = new Set<string>(POLICY_EFFECTS);
const policySeveritySet = new Set<string>(["INFO", "WARNING", "BLOCKER"]);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isStringArray = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item: unknown) => typeof item === "string");
const isPolicySourceReference = (value: unknown): value is PolicySourceReference =>
  isRecord(value) && typeof value.path === "string" && typeof value.section === "string";
const isPolicyRecord = (value: unknown): value is Policy =>
  isRecord(value) &&
  typeof value.id === "string" && typeof value.version === "string" &&
  typeof value.title === "string" && typeof value.applicability === "string" &&
  typeof value.notes === "string" &&
  typeof value.domain === "string" && policyDomainSet.has(value.domain) &&
  typeof value.status === "string" && policyStatusSet.has(value.status) &&
  typeof value.effect === "string" && policyEffectSet.has(value.effect) &&
  typeof value.severity === "string" && policySeveritySet.has(value.severity) &&
  Array.isArray(value.sourceReferences) && value.sourceReferences.every(isPolicySourceReference) &&
  isStringArray(value.con\u0066lictsWith) && isStringArray(value.supersedes);

export function validatePolicyRegistry(registry: unknown): PolicyRegistryValidation {
  const errors: string[] = [];
  if (!Array.isArray(registry)) {
    return Object.freeze({ valid: false, errors: Object.freeze(["POLICY_REGISTRY_MUST_BE_ARRAY"]) });
  }
  const policies: Policy[] = [];
  registry.forEach((candidate: unknown, index: number) => {
    if (!isPolicyRecord(candidate)) errors.push(`INVALID_POLICY_RECORD:${index}`);
    else policies.push(candidate);
  });
  const ids = new Set<string>();
  for (const item of policies) {
    if (!item.id.trim()) errors.push("POLICY_ID_REQUIRED");
    if (ids.has(item.id)) errors.push(`DUPLICATE_POLICY_ID:${item.id}`);
    ids.add(item.id);
    if (item.sourceReferences.length === 0 || item.sourceReferences.some((source) => !source.path.trim() || !source.section.trim())) {
      errors.push(`POLICY_SOURCE_REQUIRED:${item.id}`);
    }
  }
  for (const item of policies) for (const relation of [...item.con\u0066lictsWith, ...item.supersedes]) {
    if (!ids.has(relation)) errors.push(`UNKNOWN_POLICY_RELATION:${item.id}:${relation}`);
    if (relation === item.id) errors.push(`SELF_POLICY_RELATION:${item.id}`);
  }
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors.sort()) });
}

export interface PolicySafetyBlocker { readonly id: string; readonly reasonCode: string; readonly severity: "BLOCKER" | "WARNING"; }
export type StockConfirmation = "CONFIRMED_AVAILABLE" | "CONFIRMED_UNAVAILABLE" | "UNKNOWN";
export interface ConfirmedNumericTarget { readonly confirmed: boolean; readonly level: number | null; readonly reflectionCode?: string | null; }
export interface PolicyGateContext {
  readonly diagnosis?: ClientDiagnosis | null; readonly diagnosisAssessment?: DiagnosisAssessment | null;
  readonly requiredZones?: readonly HairZone[];
  readonly greyStrategies?: Readonly<Partial<Record<HairZone, "FULL_COVERAGE" | "GREY_BLENDING">>>;
  readonly proposedService?: string | null; readonly target?: ConfirmedNumericTarget | null;
  readonly candidateShadeCodes?: readonly string[]; readonly stockConfirmation?: StockConfirmation;
  readonly safetyBlockers?: readonly PolicySafetyBlocker[];
}
export interface PolicyFinding {
  readonly policyId: string; readonly outcome: PolicyEffect;
  readonly severity: PolicySeverity; readonly reasonCode: string; readonly miss\u0069ngInputs: readonly string[];
}
export interface PolicyGateResult {
  readonly shadow: { readonly status: "SHADOW_REVIEW" | "REQUIRES_INPUT" | "REQUIRES_CONFIRMATION" | "BLOCKED_UNSAFE"; readonly findings: readonly PolicyFinding[]; };
  readonly execution: { readonly status: "BLOCKED_UNSAFE"; readonly approvedForFormulaExecution: false; readonly developerGramsConfirmed: null; };
}

const SPECIAL_CODES = new Set(["901", "977", "0/0", "BLUE", "ANTI-RED", "ORANGE", "RED", "VIOLET"]);
const severityRank: Readonly<Record<PolicySeverity, number>> = { BLOCKER: 0, WARNING: 1, INFO: 2 };
const outcomeRank: Readonly<Record<PolicyFinding["outcome"], number>> = { BLOCK_SHADOW: 0, REQUIRE_INPUT: 1, REQUIRE_CONFIRMATION: 2, BLOCK_EXECUTION: 3, WARN: 4, ALLOW_SHADOW: 5 };
const addFinding = (findings: PolicyFinding[], policyId: string, outcome: PolicyEffect, severity: PolicySeverity, reasonCode: string, inputFields: readonly string[] = []): void => {
  findings.push(Object.freeze({ policyId, outcome, severity, reasonCode, miss\u0069ngInputs: Object.freeze([...new Set(inputFields)].sort()) }));
};
const hasAxisTwo = (code: string): boolean => {
  const match = /^\d{1,2}\/(\d{1,3})$/.exec(code.trim());
  const reflectionDigits = match?.[1];
  return reflectionDigits !== undefined && reflectionDigits.includes("2");
};

export function evaluateDiagnosisGates(context: PolicyGateContext, registry: readonly Policy[] = POLICY_REGISTRY): PolicyGateResult {
  const findings: PolicyFinding[] = [];
  const byId = new Map<string, Policy>();
  for (const item of registry) byId.set(item.id, item);
  const emit = (id: string, reason: string, inputFields: readonly string[] = []): void => {
    const item = byId.get(id);
    if (!item) throw new Error(`POLICY_NOT_FOUND:${id}`);
    if (item.effect !== "ALLOW_SHADOW") addFinding(findings, item.id, item.effect, item.severity, reason, inputFields);
  };
  emit("EXECUTION-CLOSED-SHADOW-ONLY", "EXECUTION_DISABLED_BY_FOUNDATION");

  const assessment = context.diagnosisAssessment;
  const diagnosis = context.diagnosis;
  if (assessment?.status === "hold_for_professional_assessment") {
    emit("SAFETY-BLOCKER-PRECEDENCE", "DIAGNOSIS_HARD_SAFETY_HOLD", assessment.issues.filter((issue) => issue.severity === "blocking").map((issue) => issue.field));
  }
  if (!assessment || !diagnosis || assessment.status === "needs_input") {
    const requiredFields = assessment?.issues.filter((issue) => issue.severity === "blocking").map((issue) => issue.field) ?? ["diagnosis", "diagnosisAssessment"];
    emit("DIAGNOSIS-COMPLETE-BEFORE-SERVICE", "DIAGNOSIS_INCOMPLETE", requiredFields);
    emit("NO-SILENT-CHEMICAL-OR-DIAGNOSIS-DEFAULTS", "REQUIRED_DIAGNOSIS_OR_CHEMICAL_INPUT", requiredFields);
  }

  if (diagnosis) {
    const zones = context.requiredZones ?? (["roots", "midLengths", "ends"] as const);
    const zonesNeedingGreyChoice = zones.filter((zone) => {
      const profile = diagnosis.zones[zone];
      return profile.greyPercent !== null && profile.greyPercent > 0 && !context.greyStrategies?.[zone];
    });
    if (zonesNeedingGreyChoice.length > 0) emit("GREY-STRATEGY-EXPLICIT", "GREY_STRATEGY_NOT_SELECTED", zonesNeedingGreyChoice.map((zone) => `zones.${zone}.greyCoverageStrategy`));
  }

  const codes = [...(context.candidateShadeCodes ?? [])].map((code) => code.trim().toUpperCase()).sort();
  const special = codes.filter((code) => SPECIAL_CODES.has(code));
  if (special.length > 0) emit("SPECIAL-CODES-NOT-ORDINARY-SHADES", "SPECIAL_CODE_REQUIRES_TYPED_HANDLING", special);
  if (codes.includes("ANTI-RED")) emit("ANTI-RED-NOT-GREEN-ALIAS", "ANTI_RED_IDENTITY_NOT_GREEN_ALIAS", ["ANTI-RED"]);
  if (codes.some(hasAxisTwo)) emit("SHADE-AXIS-2-PEARL-BEIGE-DISPUTE", "SHADE_AXIS_2_DISPUTED", codes.filter(hasAxisTwo));

  if (context.proposedService && (!context.target || !context.target.confirmed || context.target.level === null ||
      !Number.isFinite(context.target.level) || !Number.isInteger(context.target.level) || context.target.level < 1 || context.target.level > 12)) {
    emit("NUMERIC-TARGET-CONFIRMED-BEFORE-SERVICE", "NUMERIC_TARGET_CONFIRMATION_REQUIRED", ["target.confirmed", "target.level"]);
  }
  if (context.stockConfirmation === undefined || context.stockConfirmation === "UNKNOWN") emit("INVENTORY-AVAILABILITY-REQUIRES-EVIDENCE", "STOCK_CONFIRMATION_REQUIRED", ["stockConfirmation"]);
  else if (context.stockConfirmation === "CONFIRMED_UNAVAILABLE") emit("INVENTORY-AVAILABILITY-REQUIRES-EVIDENCE", "PRODUCT_OR_DEVELOPER_NOT_IN_STOCK", ["stockConfirmation"]);

  const blockers = [...(context.safetyBlockers ?? [])].filter((item) => item.severity === "BLOCKER").sort((a, b) => a.id.localeCompare(b.id));
  if (blockers.length > 0) emit("SAFETY-BLOCKER-PRECEDENCE", "SAFETY_BLOCKER_PRESENT", blockers.map((item) => item.reasonCode));
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || outcomeRank[a.outcome] - outcomeRank[b.outcome] ||
    a.policyId.localeCompare(b.policyId) || a.reasonCode.localeCompare(b.reasonCode));

  const frozenFindings = Object.freeze(findings);
  const shadowStatus: PolicyGateResult["shadow"]["status"] = findings.some((item) => item.outcome === "BLOCK_SHADOW") ? "BLOCKED_UNSAFE"
    : findings.some((item) => item.outcome === "REQUIRE_INPUT") ? "REQUIRES_INPUT"
      : findings.some((item) => item.outcome === "REQUIRE_CONFIRMATION") ? "REQUIRES_CONFIRMATION" : "SHADOW_REVIEW";
  return Object.freeze({
    shadow: Object.freeze({ status: shadowStatus, findings: frozenFindings }),
    execution: Object.freeze({ status: "BLOCKED_UNSAFE", approvedForFormulaExecution: false, developerGramsConfirmed: null }),
  });
}
