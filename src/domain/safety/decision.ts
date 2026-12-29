export type SafetyDisposition = "allow" | "review_required" | "blocked";

export interface SafetyAssessment {
  readonly disposition: SafetyDisposition;
  readonly reasons: readonly string[];
}

/** Combine independent safety gates using the most restrictive disposition. */
export function combineSafetyAssessments(
  assessments: readonly SafetyAssessment[]
): SafetyAssessment {
  const reasons = assessments.flatMap((assessment) => assessment.reasons);
  const disposition = assessments.some((item) => item.disposition === "blocked")
    ? "blocked"
    : assessments.some((item) => item.disposition === "review_required")
      ? "review_required"
      : "allow";

  return { disposition, reasons: [...new Set(reasons)] };
}
