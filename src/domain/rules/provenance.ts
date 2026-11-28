export type RuleStatus =
  | "manufacturer_verified"
  | "professionally_reviewed"
  | "experimental"
  | "retired";

export interface RuleSource {
  readonly title: string;
  readonly url: string;
  readonly revision: string;
  readonly accessedOn: string;
  readonly locator: string;
}

export interface GovernedRule<TValue> {
  readonly id: string;
  readonly brandId: string;
  readonly productLineId: string;
  readonly status: RuleStatus;
  readonly value: TValue;
  readonly source?: RuleSource;
  readonly reviewer?: string;
}

export type RuleActivation =
  | { readonly allowed: true; readonly reason: "VERIFIED_SOURCE" | "PROFESSIONAL_REVIEW" }
  | {
      readonly allowed: false;
      readonly reason: "EXPERIMENTAL_RULE" | "RETIRED_RULE" | "MISSING_PROVENANCE";
    };

/**
 * Only manufacturer-verified rules with a source, or professionally reviewed
 * rules with a named reviewer, may enter the active recommendation pipeline.
 * Experimental rules are deliberately non-executable.
 */
export function evaluateRuleActivation<TValue>(
  rule: GovernedRule<TValue>
): RuleActivation {
  if (rule.status === "retired") {
    return { allowed: false, reason: "RETIRED_RULE" };
  }

  if (rule.status === "experimental") {
    return { allowed: false, reason: "EXPERIMENTAL_RULE" };
  }

  if (rule.status === "manufacturer_verified") {
    if (!rule.source?.title || !rule.source.url || !rule.source.revision || !rule.source.locator) {
      return { allowed: false, reason: "MISSING_PROVENANCE" };
    }
    return { allowed: true, reason: "VERIFIED_SOURCE" };
  }

  if (!rule.reviewer?.trim()) {
    return { allowed: false, reason: "MISSING_PROVENANCE" };
  }

  return { allowed: true, reason: "PROFESSIONAL_REVIEW" };
}
