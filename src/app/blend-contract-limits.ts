export const BLEND_COMPONENT_MIN = 1;
export const BLEND_COMPONENT_MAX = 4;
export const BLEND_PERCENTAGE_STEP = 5;
export const BLEND_PERCENTAGE_TOTAL = 100;
export const BLEND_CANDIDATE_MIN = 1;
export const BLEND_CANDIDATE_MAX = 24;

export function isValidBlendPercentage(value: number): boolean {
  return Number.isInteger(value) && value >= BLEND_PERCENTAGE_STEP &&
    value <= BLEND_PERCENTAGE_TOTAL && value % BLEND_PERCENTAGE_STEP === 0;
}
