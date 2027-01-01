import type { BlendCandidate, BlendCandidateComponent } from "./blend-candidate-builder.js";
import type { JointBlendInput } from "./joint-blend-developer-ranking.js";

function componentRoleShare(components: readonly BlendCandidateComponent[]): number {
  let naturalPercent = 0;
  for (const component of components) {
    switch (component.role) {
      case "NATURAL":
        naturalPercent += component.percentage;
        break;
      case "PRIMARY":
      case "SECONDARY":
      case "DEPTH_ANCHOR":
        break;
      default: {
        const exhaustive: never = component.role;
        throw new Error("UNKNOWN_BLEND_COMPONENT_ROLE:" + String(exhaustive));
      }
    }
  }
  // JointBlendInput stores naturalShare as a 0..1 ratio, not percentage points.
  return naturalPercent / 100;
}

/**
 * Projects Builder candidates into the existing Joint Ranking contract.
 * NATURAL role percentages alone contribute to naturalShare; DEPTH_ANCHOR
 * is intentionally excluded as a semantic modelling choice, not a chemical
 * truth. Salon/strand-test evidence may calibrate this rule later.
 * nominalLevel is passed through as predictedLevel, a nominal shadow proxy.
 * Candidate identity, components, percentages, and blendScore are preserved.
 */
export function adaptBlendCandidatesForJointRanking(
  candidates: readonly BlendCandidate[],
): JointBlendInput[] {
  return candidates.map(candidate => ({
    candidateId: candidate.candidateId,
    components: candidate.components.map(component => ({
      shadeCode: component.shadeCode,
      percentage: component.percentage,
    })),
    predictedLevel: candidate.nominalLevel,
    naturalShare: componentRoleShare(candidate.components),
    blendScore: candidate.blendScore,
  }));
}
