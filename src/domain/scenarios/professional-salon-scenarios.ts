export type SalonScenarioDecision =
  | "professional_review"
  | "professional_assessment_and_strand_test"
  | "manufacturer_confirmation"
  | "complete_diagnosis"
  | "stop_service";

export interface ProfessionalSalonScenario {
  id: string;
  title: string;
  service: string;
  clientGoal: string;
  diagnosisFocus: readonly string[];
  colorScienceFocus: string;
  expectedDecision: SalonScenarioDecision;
  decisionReason: string;
  productInstructionRequired: true;
  provenance: "synthetic";
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

/**
 * Synthetic training scenarios for salon workflow education.
 * These records are not customer cases, product instructions, or formula examples.
 */
export const PROFESSIONAL_SALON_SCENARIOS: readonly ProfessionalSalonScenario[] = [
  {
    id: "S01",
    title: "Natural brown to lighter brown",
    service: "virgin_hair_color",
    clientGoal: "Move a natural level-5 canvas toward a softer lighter brown.",
    diagnosisFocus: ["virgin status by zone", "natural depth", "grey percentage", "porosity", "condition"],
    colorScienceFocus: "Separate depth from reflect and compare roots, mid-lengths and ends.",
    expectedDecision: "professional_review",
    decisionReason: "A complete diagnosis still needs the exact Elgon line instructions and qualified review.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S02",
    title: "Previously colored dark lengths to blonde",
    service: "color_correction",
    clientGoal: "Lighten artificial level-4-to-5 lengths substantially.",
    diagnosisFocus: ["artificial pigment", "dated color history", "banding", "elasticity", "strand test"],
    colorScienceFocus: "Do not assume oxidative color lifts previously deposited artificial pigment.",
    expectedDecision: "professional_assessment_and_strand_test",
    decisionReason: "The artificial canvas requires a separately assessed correction/lightening plan.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S03",
    title: "Mixed grey coverage",
    service: "grey_coverage",
    clientGoal: "Achieve even coverage on mixed natural and white hair.",
    diagnosisFocus: ["grey percentage by zone", "distribution", "resistant hair", "target reflect"],
    colorScienceFocus: "Grey coverage depends on the exact product line and its coverage instructions.",
    expectedDecision: "manufacturer_confirmation",
    decisionReason: "Do not infer missing grey-grid cells or shade proportions.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S04",
    title: "Orange warmth after lightening",
    service: "toner_or_color_correction",
    clientGoal: "Reduce orange warmth for a cooler finish.",
    diagnosisFocus: ["current depth", "underlying vs deposited pigment", "zone uniformity"],
    colorScienceFocus: "Blue is complementary to orange as theory, not an Elgon corrector selection.",
    expectedDecision: "manufacturer_confirmation",
    decisionReason: "Exact Elgon corrector identity, compatibility and dosage are not inferred from the wheel.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S05",
    title: "Yellow warmth to beige blonde",
    service: "toner_after_lightening",
    clientGoal: "Soften yellow without a dull or muddy result.",
    diagnosisFocus: ["yellow vs gold/orange", "porosity", "toner build-up"],
    colorScienceFocus: "Violet is complementary to yellow; deposit and porosity still affect the result.",
    expectedDecision: "manufacturer_confirmation",
    decisionReason: "The exact toner and product-specific application instructions must be confirmed.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S06",
    title: "Red reflect to neutral brown",
    service: "color_correction",
    clientGoal: "Reduce an unwanted red reflect.",
    diagnosisFocus: ["natural vs artificial red", "depth", "color history"],
    colorScienceFocus: "Green is complementary to red as theory, not a corrector SKU or dose.",
    expectedDecision: "manufacturer_confirmation",
    decisionReason: "Verify the named Elgon shade/corrector mapping for the exact line.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S07",
    title: "Hot roots",
    service: "color_unification",
    clientGoal: "Make warmer/lighter roots look consistent with lengths.",
    diagnosisFocus: ["natural root depth", "artificial lengths", "grey", "zone porosity"],
    colorScienceFocus: "Roots and lengths are different substrates and need separate assessment.",
    expectedDecision: "professional_assessment_and_strand_test",
    decisionReason: "A single global formula may worsen the zone difference.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S08",
    title: "Dark band through mid-lengths",
    service: "color_correction",
    clientGoal: "Remove a visible horizontal dark band.",
    diagnosisFocus: ["band location", "pigment type", "overlap history", "strand test"],
    colorScienceFocus: "A dark band may be accumulated artificial pigment, not a natural level difference.",
    expectedDecision: "professional_assessment_and_strand_test",
    decisionReason: "Correction requires a zone-specific assessment; stronger developer or bleach overlap is not assumed.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S09",
    title: "Porous faded ends",
    service: "color_refresh",
    clientGoal: "Refresh color without over-darkening the ends.",
    diagnosisFocus: ["root/mid/end porosity", "condition", "artificial level", "reflect"],
    colorScienceFocus: "Porous ends can absorb deposit differently from healthier roots.",
    expectedDecision: "professional_review",
    decisionReason: "The professional must assess zone-specific instructions and suitability.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S10",
    title: "Compromised hair requesting more lightening",
    service: "lightening",
    clientGoal: "Go lighter despite damage or elasticity concerns.",
    diagnosisFocus: ["elasticity", "breakage", "porosity", "prior bleach", "strand test"],
    colorScienceFocus: "Hair integrity takes priority over the requested target.",
    expectedDecision: "stop_service",
    decisionReason: "Unsafe condition or failed strand test blocks the chemical service.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S11",
    title: "Henna, metallic dye or unknown home color",
    service: "color_change",
    clientGoal: "Change color after an uncertain previous treatment.",
    diagnosisFocus: ["exact product identity", "date", "chemical history", "strand test"],
    colorScienceFocus: "Compatibility cannot be inferred from appearance or an uncertain client description.",
    expectedDecision: "professional_assessment_and_strand_test",
    decisionReason: "Unknown or complex chemical history requires in-person assessment before planning.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S12",
    title: "Uneven warmth in highlights or balayage",
    service: "highlight_toning",
    clientGoal: "Blend highlighted zones and balance warmth.",
    diagnosisFocus: ["lightened pieces", "natural base", "banding", "porosity", "existing toner"],
    colorScienceFocus: "Highlighted strands and untouched base are different canvases.",
    expectedDecision: "manufacturer_confirmation",
    decisionReason: "Confirm the exact Elgon toner/lightening product instructions and compatibility.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S13",
    title: "Faded color refresh at the same depth",
    service: "color_refresh",
    clientGoal: "Restore richness and reflect without major lift.",
    diagnosisFocus: ["fading vs build-up", "zone porosity", "current reflect"],
    colorScienceFocus: "Deposit/refresh is distinct from lifting or color correction.",
    expectedDecision: "manufacturer_confirmation",
    decisionReason: "Identify the correct Elgon product family and its own ratio and timing.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S14",
    title: "Very dark hair to pale blonde",
    service: "multi_stage_lightening",
    clientGoal: "Make a dramatic dark-to-pale-blonde transformation.",
    diagnosisFocus: ["virgin vs artificial pigment", "prior lightening", "integrity", "scalp", "strand test"],
    colorScienceFocus: "A major depth change may require stages and cannot be guaranteed from a shade code.",
    expectedDecision: "professional_assessment_and_strand_test",
    decisionReason: "A staged plan and exact product instructions are required; no one-visit promise.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S15",
    title: "Allergy reaction or irritated scalp",
    service: "any_oxidative_color_service",
    clientGoal: "Proceed despite a reaction or scalp irritation.",
    diagnosisFocus: ["allergy alert test state", "scalp condition"],
    colorScienceFocus: "A color preference cannot override a safety hold.",
    expectedDecision: "stop_service",
    decisionReason: "Do not proceed or suggest a workaround after a reaction or with an irritated/wounded scalp.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "S16",
    title: "Correct a failed previous salon color",
    service: "color_correction",
    clientGoal: "Fix a result that is too dark, warm, patchy or unexpectedly light.",
    diagnosisFocus: ["exact prior products", "timing", "zone result", "reactions", "history completeness"],
    colorScienceFocus: "Identify what happened on each zone before selecting a correction path.",
    expectedDecision: "complete_diagnosis",
    decisionReason: "Insufficient history or an unclear current canvas requires more information first.",
    productInstructionRequired: true,
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  }
];
