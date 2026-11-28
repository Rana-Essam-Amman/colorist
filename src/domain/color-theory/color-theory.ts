export const COLOR_FAMILIES = ["red", "orange", "yellow", "green", "blue", "violet"] as const;
export type ColorFamily = (typeof COLOR_FAMILIES)[number];

export const COLOR_DEPTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type ColorDepth = (typeof COLOR_DEPTHS)[number];

export const COMPLEMENTARY_FAMILY: Readonly<Record<ColorFamily, ColorFamily>> = {
  red: "green",
  orange: "blue",
  yellow: "violet",
  green: "red",
  blue: "orange",
  violet: "yellow"
};

export type PigmentObservation = {
  /** Observed dominant exposed warmth under standardized neutral lighting. */
  dominantFamily: ColorFamily | "unclear";
  /** Visual observation only; not inferred from a shade code. */
  intensity: "subtle" | "moderate" | "strong" | "unclear";
};

export type ZoneColorAssessment = {
  zone: "roots" | "midLengths" | "ends";
  naturalDepth: ColorDepth | null;
  artificialDepth: ColorDepth | null;
  targetDepth: ColorDepth | null;
  existingArtificialColor: boolean | "unknown";
  pigmentObservation: PigmentObservation;
  porosity: "low" | "medium" | "high" | "unknown";
  condition: "healthy" | "dry" | "porous" | "damaged" | "elasticityConcern" | "unknown";
};

export type ColorTheoryFindingCode =
  | "missing_depth"
  | "target_lighter_than_artificial_color"
  | "pigment_unclear"
  | "porosity_unknown"
  | "condition_not_safe_to_assume"
  | "complementary_family_reference"
  | "same_depth_not_same_result";

export interface ColorTheoryFinding {
  code: ColorTheoryFindingCode;
  severity: "information" | "caution" | "blocking";
  message: string;
  complementaryFamily?: ColorFamily;
}

export interface ColorTheoryAssessment {
  zone: ZoneColorAssessment["zone"];
  findings: ColorTheoryFinding[];
  formulaGenerationAllowed: false;
}

/**
 * Educational color-theory assessment only.
 * It does not calculate a dye formula, developer, lift, timing or corrector dose.
 */
export const assessZoneColorTheory = (zone: ZoneColorAssessment): ColorTheoryAssessment => {
  const findings: ColorTheoryFinding[] = [];

  if (zone.naturalDepth === null || zone.targetDepth === null) {
    findings.push({
      code: "missing_depth",
      severity: "blocking",
      message: "Record natural depth and target depth from a professional assessment before evaluating the color path."
    });
  }

  if (zone.existingArtificialColor === true &&
      zone.artificialDepth !== null &&
      zone.targetDepth !== null &&
      zone.targetDepth < zone.artificialDepth) {
    findings.push({
      code: "target_lighter_than_artificial_color",
      severity: "blocking",
      message: "The target is lighter than the recorded artificial color. Do not assume oxidative color will lift previously deposited artificial pigment; require a separately assessed correction/lightening protocol."
    });
  }

  if (zone.pigmentObservation.dominantFamily === "unclear" ||
      zone.pigmentObservation.intensity === "unclear") {
    findings.push({
      code: "pigment_unclear",
      severity: "blocking",
      message: "The exposed underlying pigment is not sufficiently identified. Reassess under standardized neutral lighting."
    });
  } else {
    findings.push({
      code: "complementary_family_reference",
      severity: "information",
      message: `The complementary color-theory reference for observed ${zone.pigmentObservation.dominantFamily} is ${COMPLEMENTARY_FAMILY[zone.pigmentObservation.dominantFamily]}. This is a theory reference, not an instruction to add a named Elgon corrector.`,
      complementaryFamily: COMPLEMENTARY_FAMILY[zone.pigmentObservation.dominantFamily]
    });
  }

  if (zone.porosity === "unknown") {
    findings.push({
      code: "porosity_unknown",
      severity: "blocking",
      message: "Assess porosity separately for this zone; do not assume roots, mid-lengths and ends absorb color identically."
    });
  }

  if (zone.condition === "unknown" || zone.condition === "damaged" || zone.condition === "elasticityConcern") {
    findings.push({
      code: "condition_not_safe_to_assume",
      severity: "blocking",
      message: "Hair condition requires professional assessment and, where appropriate, a strand test before a chemical protocol is selected."
    });
  }

  if (zone.naturalDepth !== null && zone.targetDepth !== null && zone.naturalDepth === zone.targetDepth) {
    findings.push({
      code: "same_depth_not_same_result",
      severity: "caution",
      message: "Equal depth numbers do not guarantee equal results: reflect, underlying pigment, artificial history, porosity and zone condition still affect the outcome."
    });
  }

  return { zone: zone.zone, findings, formulaGenerationAllowed: false };
};
