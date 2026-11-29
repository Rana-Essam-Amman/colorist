import type { RuleStatus } from "./provenance.js";
import {
  isNonBlankString,
  isOfficialElgonSource,
  isUsableRuleInput,
  isValidCalendarDate,
  isValidHttpsSource
} from "./technical-rule-evidence.js";

export type ElgonMarket = "IT" | "JO";
export type HairZone = "roots" | "mid_lengths" | "ends" | "global" | "highlights";
export type ServiceType =
  | "full_color"
  | "root_retouch"
  | "grey_coverage"
  | "color_unification"
  | "highlights"
  | "babylights"
  | "balayage"
  | "lowlights"
  | "toning"
  | "color_correction"
  | "lightening"
  | "repigmentation";

export interface TechnicalRuleEvidence {
  readonly documentTitle: string;
  readonly sourceUrl: string;
  readonly sourceRevision: string;
  readonly locator: string;
  readonly accessedOn: string;
  /** Market of the source document; this is not the salon's market. */
  readonly sourceMarket: "IT";
  readonly productLineId: "moda-styling-125ml";
}

export interface TechnicalRule<TPayload> {
  readonly id: string;
  readonly brandId: "elgon";
  readonly productLineId: "moda-styling-125ml";
  readonly status: RuleStatus;
  readonly evidence: TechnicalRuleEvidence;
  /** Markets explicitly approved after source and product-equivalence review. */
  readonly applicableMarkets: readonly ElgonMarket[];
  readonly reviewer?: string;
  readonly services: readonly ServiceType[];
  readonly zones: readonly HairZone[];
  readonly requiredInputs: readonly string[];
  readonly payload: TPayload;
}

export interface TechnicalRuleContext {
  readonly market: ElgonMarket;
  readonly productLineId: "moda-styling-125ml";
  readonly service: ServiceType;
  readonly zone: HairZone;
  readonly suppliedInputs: Readonly<Record<string, unknown>>;
}

export type TechnicalRuleDecision =
  | { readonly executable: true; readonly reason: "MANUFACTURER_EVIDENCE" | "PROFESSIONAL_REVIEW" }
  | {
      readonly executable: false;
      readonly reason:
        | "RETIRED_RULE"
        | "EXPERIMENTAL_RULE"
        | "MISSING_EVIDENCE"
        | "MISSING_REVIEWER"
        | "MARKET_NOT_APPROVED"
        | "PRODUCT_LINE_MISMATCH"
        | "SERVICE_NOT_SUPPORTED"
        | "ZONE_NOT_SUPPORTED"
        | "MISSING_REQUIRED_INPUT"
        | "INVALID_REQUIRED_INPUT"
        | "INVALID_RULE_SCOPE";
      readonly detail?: string;
    };

const isKnownRevision = (revision: unknown): boolean =>
  isNonBlankString(revision) &&
  !["unknown", "unidentified", "n/a", "not available"].includes(revision.trim().toLowerCase());

/**
 * Checks whether an evidence-governed rule applies to this exact consultation.
 * Manufacturer-verified rules require an official Elgon source; Italian source
 * evidence does not automatically authorize execution in Jordan.
 * This gate does not decide chemistry or calculate a formula.
 */
export function evaluateTechnicalRule<TPayload>(
  rule: TechnicalRule<TPayload>,
  context: TechnicalRuleContext
): TechnicalRuleDecision {
  if (rule.status === "retired") {
    return { executable: false, reason: "RETIRED_RULE" };
  }
  if (rule.status === "experimental") {
    return { executable: false, reason: "EXPERIMENTAL_RULE" };
  }

  if (
    !isNonBlankString(rule.id) ||
    !["manufacturer_verified", "professionally_reviewed", "experimental", "retired"].includes(rule.status) ||
    rule.brandId !== "elgon" ||
    !Array.isArray(rule.applicableMarkets) ||
    !Array.isArray(rule.services) ||
    !Array.isArray(rule.zones) ||
    !Array.isArray(rule.requiredInputs) ||
    rule.applicableMarkets.length === 0 ||
    rule.services.length === 0 ||
    rule.zones.length === 0 ||
    rule.requiredInputs.length === 0 ||
    rule.requiredInputs.some((input) => typeof input !== "string" || input.trim().length === 0) ||
    !context.suppliedInputs ||
    typeof context.suppliedInputs !== "object" ||
    Array.isArray(context.suppliedInputs)
  ) {
    return { executable: false, reason: "INVALID_RULE_SCOPE" };
  }

  const evidence = rule.evidence;
  if (
    !isNonBlankString(evidence?.documentTitle) ||
    !isValidHttpsSource(evidence.sourceUrl) ||
    !isKnownRevision(evidence.sourceRevision) ||
    !isNonBlankString(evidence.locator) ||
    !isValidCalendarDate(evidence.accessedOn) ||
    evidence.sourceMarket !== "IT" ||
    evidence.productLineId !== rule.productLineId
  ) {
    return { executable: false, reason: "MISSING_EVIDENCE" };
  }

  if (rule.status === "manufacturer_verified" && !isOfficialElgonSource(evidence.sourceUrl)) {
    return { executable: false, reason: "MISSING_EVIDENCE", detail: "manufacturer_source_not_official" };
  }

  if (rule.status === "professionally_reviewed" && !isNonBlankString(rule.reviewer)) {
    return { executable: false, reason: "MISSING_REVIEWER" };
  }
  if (!rule.applicableMarkets.includes(context.market)) {
    return { executable: false, reason: "MARKET_NOT_APPROVED" };
  }
  if (
    evidence.productLineId !== context.productLineId ||
    rule.productLineId !== context.productLineId
  ) {
    return { executable: false, reason: "PRODUCT_LINE_MISMATCH" };
  }
  if (!rule.services.includes(context.service)) {
    return { executable: false, reason: "SERVICE_NOT_SUPPORTED" };
  }
  if (!rule.zones.includes(context.zone)) {
    return { executable: false, reason: "ZONE_NOT_SUPPORTED" };
  }

  for (const input of rule.requiredInputs) {
    if (!Object.hasOwn(context.suppliedInputs, input) ||
        context.suppliedInputs[input] === null ||
        context.suppliedInputs[input] === undefined) {
      return { executable: false, reason: "MISSING_REQUIRED_INPUT", detail: input };
    }
    if (!isUsableRuleInput(context.suppliedInputs[input])) {
      return { executable: false, reason: "INVALID_REQUIRED_INPUT", detail: input };
    }
  }

  return rule.status === "manufacturer_verified"
    ? { executable: true, reason: "MANUFACTURER_EVIDENCE" }
    : { executable: true, reason: "PROFESSIONAL_REVIEW" };
}
