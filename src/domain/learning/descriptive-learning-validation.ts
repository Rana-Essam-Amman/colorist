import { SERVICE_TYPES, type ServiceType } from "../diagnosis/client-diagnosis.js";
import type {
  EvennessDistribution,
  LearningContribution,
  OutcomeDistribution,
  StartingLevelBand
} from "./descriptive-learning-types.js";

const isValidObservedMonth = (value: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export const hasText = (value: string): boolean => value.trim().length > 0;
export const isService = (value: string): value is ServiceType =>
  (SERVICE_TYPES as readonly string[]).includes(value);
export const isStartingLevelBand = (value: string): value is StartingLevelBand =>
  ["1-3", "4-6", "7-9", "10-12"].includes(value);

export const isContributionValid = (item: LearningContribution): boolean =>
  hasText(item.contributionId) &&
  /^[A-Z]{2}$/.test(item.jurisdictionCode) &&
  item.eligibility === "eligible" &&
  isService(item.service) &&
  isStartingLevelBand(item.startingLevelBand) &&
  hasText(item.catalogVersion) &&
  isValidObservedMonth(item.observedMonth) &&
  (item.targetResult === null ||
    ["metTarget", "partiallyMetTarget", "missedTarget", "notAssessed"].includes(item.targetResult)) &&
  (item.evenness === null ||
    ["even", "slightlyUneven", "uneven", "notAssessed"].includes(item.evenness));

type MutableOutcomeDistribution = { -readonly [Key in keyof OutcomeDistribution]: number };
type MutableEvennessDistribution = { -readonly [Key in keyof EvennessDistribution]: number };

export const emptyOutcomeDistribution = (): MutableOutcomeDistribution => ({
  metTarget: 0,
  partiallyMetTarget: 0,
  missedTarget: 0,
  notAssessed: 0
});

export const emptyEvennessDistribution = (): MutableEvennessDistribution => ({
  even: 0,
  slightlyUneven: 0,
  uneven: 0,
  notAssessed: 0
});

/**
 * Produces aggregate descriptive evidence for one exact, compatible population.
 * It does not train a model, predict a result, expose contribution IDs, or emit
 * chemical instructions. The 20-case threshold is a product gate, not an
 * anonymity guarantee; production query controls and privacy review remain required.
 */
