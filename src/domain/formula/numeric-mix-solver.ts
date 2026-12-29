import catalog from "../../../data/elgon/italy/moda-styling.catalog.json";
import shadeClassification from "../../../data/elgon/italy/moda-styling-shade-classification.json";

export type ReflectionAxis =
  | "natural" | "ash" | "beige" | "gold" | "copper"
  | "red" | "mahogany" | "violet" | "brown" | "olive";

export const REFLECTION_AXES: readonly ReflectionAxis[] = [
  "natural", "ash", "beige", "gold", "copper", "red", "mahogany", "violet", "brown", "olive",
];
export type ReflectionVector = Record<ReflectionAxis, number>;
export type ShadeKnowledge = "known" | "unknown";

export const NUMERIC_MIX_SCORE_WEIGHTS = Object.freeze({
  levelError: 1,
  reflectionVectorError: 1,
  reflectionIntensityError: 1,
  additionalComponentPenalty: 0,
});

export interface NumericShadeCard {
  code: string;
  level: number | null;
  primaryReflection: ReflectionAxis | null;
  secondaryReflection: ReflectionAxis | null;
  reflection: ReflectionVector | null;
  reflectionIntensity: number | null;
  knowledge: ShadeKnowledge;
  reason?: "SPECIAL_FAMILY" | "UNSUPPORTED_LEVEL" | "AMBIGUOUS_REFLECTION_CODE" | "UNSUPPORTED_REFLECTION";
}

const reflectionNameToAxis: Readonly<Record<string, ReflectionAxis>> = {
  Natural: "natural",
  Ash: "ash",
  Beige: "beige",
  Golden: "gold",
  Copper: "copper",
  Red: "red",
  Mahogany: "mahogany",
  Violet: "violet",
  Brown: "brown",
  Olive: "olive",
};

const reflectionDigitToAxis = new Map<string, ReflectionAxis>();
for (const item of shadeClassification.reflectionScale) {
  const axis = reflectionNameToAxis[item.name];
  if (axis !== undefined) reflectionDigitToAxis.set(item.digit, axis);
}

function isReflectionAxis(value: string): value is ReflectionAxis {
  return REFLECTION_AXES.some((axis) => axis === value);
}

const supportedLevels = new Set(
  shadeClassification.levelScale
    .filter((item) => item.status === "supported")
    .map((item) => item.level),
);

function emptyVector(): ReflectionVector {
  return {
    natural: 0, ash: 0, beige: 0, gold: 0, copper: 0,
    red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0,
  };
}

function makeUnknown(
  code: string,
  reason: NonNullable<NumericShadeCard["reason"]>,
  level: number | null,
): NumericShadeCard {
  return {
    code,
    level,
    primaryReflection: null,
    secondaryReflection: null,
    reflection: null,
    reflectionIntensity: null,
    knowledge: "unknown",
    reason,
  };
}

/**
 * Builds a shadow-only numeric card from the repository's transcribed catalog
 * and its in-repository reflection digit dictionary. The intensity values are
 * internal model coefficients, not manufacturer specifications.
 */
export function buildNumericShadeCards(): NumericShadeCard[] {
  return catalog.entries
    .filter((entry) => entry.entryType === "shade")
    .map((entry) => {
      const code = entry.code;
      if (entry.family === "Ultra Blondes" || entry.family === "Chroma" || entry.family === "Toners") {
        return makeUnknown(code, "SPECIAL_FAMILY", typeof entry.depth === "number" ? entry.depth : null);
      }
      const match = /^(\d{1,2})(?:\/(\d+))?$/.exec(code);
      if (match === null) return makeUnknown(code, "SPECIAL_FAMILY", null);

      const level = Number(match[1]);
      if (!supportedLevels.has(level)) {
        return makeUnknown(code, level === 12 ? "SPECIAL_FAMILY" : "UNSUPPORTED_LEVEL", level);
      }

      const digits = match[2] ?? "";
      if (digits.length > 2) {
        return makeUnknown(code, "AMBIGUOUS_REFLECTION_CODE", level);
      }

      const primaryDigit = digits.length > 0 ? digits.charAt(0) : "0";
      const secondaryDigit = digits.length > 1 ? digits.charAt(1) : undefined;
      const primaryReflection = reflectionDigitToAxis.get(primaryDigit);
      const secondaryReflection = secondaryDigit === undefined
        ? null
        : reflectionDigitToAxis.get(secondaryDigit);

      if (primaryReflection === undefined) {
        return makeUnknown(code, "UNSUPPORTED_REFLECTION", level);
      }
      if (secondaryDigit !== undefined && secondaryReflection === undefined) {
        return makeUnknown(code, "UNSUPPORTED_REFLECTION", level);
      }

      const reflection = emptyVector();
      if (secondaryReflection === null || secondaryReflection === undefined) {
        reflection[primaryReflection] = 1;
      } else {
        // Primary and secondary are model weights 2:1, normalized to unit sum.
        reflection[primaryReflection] += 2 / 3;
        reflection[secondaryReflection] += 1 / 3;
      }

      // Internal model coefficient: plain/one-digit = 1; two-digit = 1.5.
      const reflectionIntensity = digits.length === 2 ? 1.5 : 1;

      const card: NumericShadeCard = {
        code,
        level,
        primaryReflection,
        secondaryReflection: secondaryReflection ?? null,
        reflection,
        reflectionIntensity,
        knowledge: "known",
      };
      return card;
    })
    .sort((left, right) => left.code < right.code ? -1 : left.code > right.code ? 1 : 0);
}

export interface NumericMixTarget {
  targetLevel: number;
  reflection: Partial<ReflectionVector>;
  reflectionIntensity: number;
  totalGrams: number;
  allowedShadeCodes?: readonly string[];
  forbiddenShadeCodes?: readonly string[];
  maxComponents?: number;
  maxComponentLevelDistance?: number;
  minNaturalComponentShare?: number;
}

export interface ValidatedNumericMixTarget {
  targetLevel: number;
  reflection: ReflectionVector;
  reflectionIntensity: number;
  totalGrams: number;
  allowedShadeCodes?: readonly string[];
  forbiddenShadeCodes?: readonly string[];
  maxComponents: 1 | 2 | 3;
  maxComponentLevelDistance: number;
  minNaturalComponentShare?: number;
}

export type NumericTargetValidation =
  | { valid: true; target: ValidatedNumericMixTarget }
  | { valid: false; reason: "LEVEL_OUT_OF_RANGE" | "UNSUPPORTED_TARGET_LEVEL" | "INVALID_TOTAL_GRAMS" | "INVALID_MAX_COMPONENTS" | "EMPTY_REFLECTION_VECTOR" | "UNKNOWN_REFLECTION_AXIS" | "INVALID_REFLECTION_VALUE" | "INVALID_REFLECTION_INTENSITY" | "INVALID_MAX_COMPONENT_LEVEL_DISTANCE" | "INVALID_MIN_NATURAL_COMPONENT_SHARE" };

export function normalizeReflectionVector(
  input: Partial<ReflectionVector>,
): { valid: true; reflection: ReflectionVector } | { valid: false; reason: "EMPTY_REFLECTION_VECTOR" | "UNKNOWN_REFLECTION_AXIS" | "INVALID_REFLECTION_VALUE" } {
  const output = emptyVector();
  const keys = Object.keys(input);
  if (keys.length === 0) return { valid: false, reason: "EMPTY_REFLECTION_VECTOR" };

  for (const key of keys) {
    if (!isReflectionAxis(key)) {
      return { valid: false, reason: "UNKNOWN_REFLECTION_AXIS" };
    }
    const value = input[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      return { valid: false, reason: "INVALID_REFLECTION_VALUE" };
    }
    output[key] = value;
  }

  const sum = REFLECTION_AXES.reduce((total, axis) => total + output[axis], 0);
  if (sum <= 0) return { valid: false, reason: "EMPTY_REFLECTION_VECTOR" };
  for (const axis of REFLECTION_AXES) output[axis] = output[axis] / sum;
  return { valid: true, reflection: output };
}

export function validateNumericMixTarget(input: NumericMixTarget): NumericTargetValidation {
  if (!Number.isFinite(input.targetLevel) || input.targetLevel < 1 || input.targetLevel > 10) {
    return { valid: false, reason: "LEVEL_OUT_OF_RANGE" };
  }
  if (input.targetLevel === 2) {
    return { valid: false, reason: "UNSUPPORTED_TARGET_LEVEL" };
  }
  if (!Number.isFinite(input.totalGrams) || input.totalGrams <= 0 ||
      !Number.isInteger(input.totalGrams * 2)) {
    return { valid: false, reason: "INVALID_TOTAL_GRAMS" };
  }
  if (!Number.isFinite(input.reflectionIntensity) || input.reflectionIntensity < 0) {
    return { valid: false, reason: "INVALID_REFLECTION_INTENSITY" };
  }
  if (input.maxComponentLevelDistance !== undefined &&
      (!Number.isFinite(input.maxComponentLevelDistance) || input.maxComponentLevelDistance < 0)) {
    return { valid: false, reason: "INVALID_MAX_COMPONENT_LEVEL_DISTANCE" };
  }
  if (input.minNaturalComponentShare !== undefined &&
      (!Number.isFinite(input.minNaturalComponentShare) ||
       input.minNaturalComponentShare < 0 || input.minNaturalComponentShare > 1)) {
    return { valid: false, reason: "INVALID_MIN_NATURAL_COMPONENT_SHARE" };
  }
  if (input.maxComponents !== undefined && input.maxComponents !== 1 && input.maxComponents !== 2 && input.maxComponents !== 3) {
    return { valid: false, reason: "INVALID_MAX_COMPONENTS" };
  }
  const normalized = normalizeReflectionVector(input.reflection);
  if (!normalized.valid) return normalized;

  return {
    valid: true,
    target: {
      targetLevel: input.targetLevel,
      reflection: normalized.reflection,
      reflectionIntensity: input.reflectionIntensity,
      totalGrams: input.totalGrams,
      ...(input.allowedShadeCodes === undefined ? {} : { allowedShadeCodes: input.allowedShadeCodes }),
      ...(input.forbiddenShadeCodes === undefined ? {} : { forbiddenShadeCodes: input.forbiddenShadeCodes }),
      maxComponents: input.maxComponents ?? 2,
      // Internal planning constraint only; not an Elgon manufacturer instruction.
      maxComponentLevelDistance: input.maxComponentLevelDistance ?? 2,
      ...(input.minNaturalComponentShare === undefined ? {} : { minNaturalComponentShare: input.minNaturalComponentShare }),
    },
  };
}

export interface NumericMixComponent {
  shadeCode: string;
  grams: number;
}

export interface NumericMixCandidate {
  components: NumericMixComponent[];
  predictedLevel: number;
  predictedReflection: ReflectionVector;
  predictedReflectionIntensity: number;
  levelError: number;
  reflectionError: number;
  score: number;
  maxComponentLevelDistance: number;
  gramWeightedComponentLevelDistance: number;
  warnings: string[];
}

function rounded(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function compareShadeCards(left: NumericShadeCard, right: NumericShadeCard): number {
  const levelDelta = (left.level ?? Number.MAX_SAFE_INTEGER) - (right.level ?? Number.MAX_SAFE_INTEGER);
  if (levelDelta !== 0) return levelDelta;
  const axisIndex = (axis: ReflectionAxis | null): number =>
    axis === null ? -1 : REFLECTION_AXES.indexOf(axis);
  const primaryDelta = axisIndex(left.primaryReflection) - axisIndex(right.primaryReflection);
  if (primaryDelta !== 0) return primaryDelta;
  const secondaryDelta = axisIndex(left.secondaryReflection) - axisIndex(right.secondaryReflection);
  if (secondaryDelta !== 0) return secondaryDelta;
  const leftSuffix = Number(left.code.split("/")[1] ?? "0");
  const rightSuffix = Number(right.code.split("/")[1] ?? "0");
  if (leftSuffix !== rightSuffix) return leftSuffix - rightSuffix;
  return left.code < right.code ? -1 : left.code > right.code ? 1 : 0;
}

function compareCandidates(
  left: NumericMixCandidate,
  right: NumericMixCandidate,
  cards: ReadonlyMap<string, NumericShadeCard>,
): number {
  if (left.components.length !== right.components.length &&
      Math.abs(left.score - right.score) <= 0.000000001) {
    return left.components.length - right.components.length;
  }
  if (left.score !== right.score) return left.score - right.score;
  if (left.components.length !== right.components.length) return left.components.length - right.components.length;
  if (left.maxComponentLevelDistance !== right.maxComponentLevelDistance) {
    return left.maxComponentLevelDistance - right.maxComponentLevelDistance;
  }
  if (left.gramWeightedComponentLevelDistance !== right.gramWeightedComponentLevelDistance) {
    return left.gramWeightedComponentLevelDistance - right.gramWeightedComponentLevelDistance;
  }
  for (let index = 0; index < left.components.length; index += 1) {
    const a = left.components[index];
    const b = right.components[index];
    if (a === undefined || b === undefined) continue;
    const aCard = cards.get(a.shadeCode);
    const bCard = cards.get(b.shadeCode);
    if (aCard !== undefined && bCard !== undefined) {
      const order = compareShadeCards(aCard, bCard);
      if (order !== 0) return order;
    }
  }
  // Final tie-break: gram amounts ascending in numeric shade order.
  for (let index = 0; index < left.components.length; index += 1) {
    const delta = (left.components[index]?.grams ?? 0) - (right.components[index]?.grams ?? 0);
    if (delta !== 0) return delta;
  }
  return 0;
}

function makeCandidate(
  components: NumericMixComponent[],
  cards: ReadonlyMap<string, NumericShadeCard>,
  target: ValidatedNumericMixTarget,
): NumericMixCandidate {
  const total = components.reduce((sum, component) => sum + component.grams, 0);
  const predictedLevel = rounded(components.reduce((sum, component) => {
    return sum + (cards.get(component.shadeCode)?.level ?? 0) * component.grams;
  }, 0) / total);
  const predictedReflection = emptyVector();
  const predictedReflectionIntensity = rounded(components.reduce((sum, component) => {
    const card = cards.get(component.shadeCode);
    return sum + (card?.reflectionIntensity ?? 0) * component.grams;
  }, 0) / total);

  for (const axis of REFLECTION_AXES) {
    predictedReflection[axis] = rounded(components.reduce((sum, component) => {
      const card = cards.get(component.shadeCode);
      return sum + (card?.reflection?.[axis] ?? 0) * component.grams;
    }, 0) / total);
  }

  const levelError = rounded(Math.abs(predictedLevel - target.targetLevel));
  const componentDistances = components.map((component) =>
    Math.abs((cards.get(component.shadeCode)?.level ?? target.targetLevel) - target.targetLevel));
  const maxComponentLevelDistance = rounded(Math.max(0, ...componentDistances));
  const gramWeightedComponentLevelDistance = rounded(components.reduce((sum, component, index) =>
    sum + (componentDistances[index] ?? 0) * component.grams, 0) / total);
  const vectorDistance = Math.sqrt(REFLECTION_AXES.reduce((sum, axis) => {
    const delta = predictedReflection[axis] - target.reflection[axis];
    return sum + delta * delta;
  }, 0));
  const intensityError = Math.abs(predictedReflectionIntensity - target.reflectionIntensity);
  const reflectionError = rounded(
    NUMERIC_MIX_SCORE_WEIGHTS.reflectionVectorError * vectorDistance +
    NUMERIC_MIX_SCORE_WEIGHTS.reflectionIntensityError * intensityError,
  );
  const componentPenalty = NUMERIC_MIX_SCORE_WEIGHTS.additionalComponentPenalty *
    Math.max(0, components.length - 1);

  return {
    components: components.map((component) => ({ ...component, grams: rounded(component.grams) })),
    predictedLevel,
    predictedReflection,
    predictedReflectionIntensity,
    levelError,
    reflectionError,
    score: rounded(NUMERIC_MIX_SCORE_WEIGHTS.levelError * levelError + reflectionError + componentPenalty),
    maxComponentLevelDistance,
    gramWeightedComponentLevelDistance,
    warnings: [],
  };
}

/** Deterministic one/two/three-shade search. The ±2 default component-level window is an internal planning coefficient, not Elgon guidance; no oxidant/corrector logic. */
export function solveNumericMix(
  cards: readonly NumericShadeCard[],
  input: NumericMixTarget,
): { candidates: NumericMixCandidate[]; invalidReason?: string } {
  const validation = validateNumericMixTarget(input);
  if (!validation.valid) return { candidates: [], invalidReason: validation.reason };

  const target = validation.target;
  const forbidden = new Set(target.forbiddenShadeCodes ?? []);
  const allowed = target.allowedShadeCodes === undefined ? null : new Set(target.allowedShadeCodes);
  const eligible = cards
    .filter((card) => card.knowledge === "known" && card.level !== null && card.reflection !== null &&
      card.reflectionIntensity !== null &&
      Math.abs(card.level - target.targetLevel) <= target.maxComponentLevelDistance &&
      !forbidden.has(card.code) &&
      (allowed === null || allowed.has(card.code)))
    .slice()
    .sort(compareShadeCards);
  const byCode = new Map(eligible.map((card) => [card.code, card]));
  const isDedicatedNatural = (card: NumericShadeCard): boolean =>
    card.reflection?.natural === 1 &&
    REFLECTION_AXES.every((axis) => axis === "natural" || card.reflection?.[axis] === 0);
  const meetsNaturalShare = (parts: readonly NumericMixComponent[]): boolean => {
    const minimum = target.minNaturalComponentShare ?? 0;
    if (minimum <= 0) return true;
    const naturalGrams = parts.reduce((sum, part) => {
      const card = byCode.get(part.shadeCode);
      return sum + (card !== undefined && isDedicatedNatural(card) ? part.grams : 0);
    }, 0);
    return naturalGrams / target.totalGrams + 1e-12 >= minimum;
  };
  const candidates: NumericMixCandidate[] = [];

  for (const card of eligible) {
    const components = [{ shadeCode: card.code, grams: target.totalGrams }];
    if (meetsNaturalShare(components)) candidates.push(makeCandidate(components, byCode, target));
  }

  if (target.maxComponents >= 2) {
    const totalHalfGrams = Math.round(target.totalGrams * 2);
    for (let leftIndex = 0; leftIndex < eligible.length; leftIndex += 1) {
      const left = eligible[leftIndex];
      if (left === undefined) continue;
      for (let rightIndex = leftIndex + 1; rightIndex < eligible.length; rightIndex += 1) {
        const right = eligible[rightIndex];
        if (right === undefined) continue;
        for (let leftHalfGrams = 1; leftHalfGrams < totalHalfGrams; leftHalfGrams += 1) {
          const leftGrams = leftHalfGrams / 2;
          const rightGrams = target.totalGrams - leftGrams;
          if (rightGrams <= 0 || !Number.isInteger(rightGrams * 2)) continue;
          const components = [
            { shadeCode: left.code, grams: leftGrams },
            { shadeCode: right.code, grams: rightGrams },
          ];
          if (meetsNaturalShare(components)) candidates.push(makeCandidate(components, byCode, target));
        }
      }
    }
  }

  if (target.maxComponents === 3) {
    // Existing one/two-component candidates provide a safe top-two score bound.
    // A triple's total score cannot be below its rounded level error.
    candidates.sort((left, right) => compareCandidates(left, right, byCode));
    let firstOverall = candidates[0];
    let secondOverall = candidates[1];
    let secondPlaceScore = secondOverall?.score;
    const stepUnits = Math.round(target.totalGrams * 2);
    const minimumNaturalUnits = Math.ceil((target.minNaturalComponentShare ?? 0) * stepUnits - 1e-12);
    const naturalFlags = eligible.map(isDedicatedNatural);
    const reflectionTargets = REFLECTION_AXES.map((axis) => target.reflection[axis]);
    const reflectionVectors = eligible.map((card) =>
      REFLECTION_AXES.map((axis) => card.reflection?.[axis] ?? 0));
    const intensityValues = eligible.map((card) => card.reflectionIntensity ?? 0);
    const segmentDistanceSquared = (
      left: readonly number[],
      right: readonly number[],
    ): number => {
      let projectionNumerator = 0;
      let segmentLengthSquared = 0;
      for (let axisIndex = 0; axisIndex < REFLECTION_AXES.length; axisIndex += 1) {
        const leftValue = left[axisIndex] ?? 0;
        const delta = (right[axisIndex] ?? 0) - leftValue;
        projectionNumerator += ((reflectionTargets[axisIndex] ?? 0) - leftValue) * delta;
        segmentLengthSquared += delta * delta;
      }
      const fraction = segmentLengthSquared === 0
        ? 0
        : Math.min(1, Math.max(0, projectionNumerator / segmentLengthSquared));
      let distanceSquared = 0;
      for (let axisIndex = 0; axisIndex < REFLECTION_AXES.length; axisIndex += 1) {
        const projected = (left[axisIndex] ?? 0) +
          ((right[axisIndex] ?? 0) - (left[axisIndex] ?? 0)) * fraction;
        const delta = (reflectionTargets[axisIndex] ?? 0) - projected;
        distanceSquared += delta * delta;
      }
      return distanceSquared;
    };
    const triangleDistanceSquared = (
      firstVector: readonly number[],
      secondVector: readonly number[],
      thirdVector: readonly number[],
    ): number => {
      let uu = 0;
      let uv = 0;
      let vv = 0;
      let du = 0;
      let dv = 0;
      for (let axisIndex = 0; axisIndex < REFLECTION_AXES.length; axisIndex += 1) {
        const firstValue = firstVector[axisIndex] ?? 0;
        const u = (secondVector[axisIndex] ?? 0) - firstValue;
        const v = (thirdVector[axisIndex] ?? 0) - firstValue;
        const d = (reflectionTargets[axisIndex] ?? 0) - firstValue;
        uu += u * u;
        uv += u * v;
        vv += v * v;
        du += d * u;
        dv += d * v;
      }
      let minimum = Math.min(
        segmentDistanceSquared(firstVector, secondVector),
        segmentDistanceSquared(firstVector, thirdVector),
        segmentDistanceSquared(secondVector, thirdVector),
      );
      const determinant = uu * vv - uv * uv;
      if (determinant > 1e-15) {
        const firstWeight = (du * vv - dv * uv) / determinant;
        const secondWeight = (dv * uu - du * uv) / determinant;
        if (firstWeight >= 0 && secondWeight >= 0 && firstWeight + secondWeight <= 1) {
          let planeDistanceSquared = 0;
          for (let axisIndex = 0; axisIndex < REFLECTION_AXES.length; axisIndex += 1) {
            const firstValue = firstVector[axisIndex] ?? 0;
            const u = (secondVector[axisIndex] ?? 0) - firstValue;
            const v = (thirdVector[axisIndex] ?? 0) - firstValue;
            const d = (reflectionTargets[axisIndex] ?? 0) - firstValue;
            const residual = d - firstWeight * u - secondWeight * v;
            planeDistanceSquared += residual * residual;
          }
          minimum = Math.min(minimum, planeDistanceSquared);
        }
      }
      return minimum;
    };
    let bestTriple: NumericMixCandidate | undefined;
    let secondTriple: NumericMixCandidate | undefined;

    // Enumerate index triples directly: avoid materializing the O(n^3) index-set
    // array. Check natural-share feasibility in integer half-gram units before
    // allocating component arrays or candidate objects.
    for (let firstIndex = 0; firstIndex < eligible.length; firstIndex += 1) {
      const first = eligible[firstIndex];
      if (first === undefined) continue;
      for (let secondIndex = firstIndex + 1; secondIndex < eligible.length; secondIndex += 1) {
        const second = eligible[secondIndex];
        if (second === undefined) continue;
        for (let thirdIndex = secondIndex + 1; thirdIndex < eligible.length; thirdIndex += 1) {
          const third = eligible[thirdIndex];
          if (third === undefined || first.code === second.code ||
              first.code === third.code || second.code === third.code) continue;
          const firstNatural = naturalFlags[firstIndex] === true;
          const secondNatural = naturalFlags[secondIndex] === true;
          const thirdNatural = naturalFlags[thirdIndex] === true;
          if (minimumNaturalUnits > 0 && !firstNatural && !secondNatural && !thirdNatural) continue;
          if (minimumNaturalUnits > 0) {
            const naturalCardCount = Number(firstNatural) + Number(secondNatural) + Number(thirdNatural);
            const maximumNaturalUnits = stepUnits - (3 - naturalCardCount);
            if (maximumNaturalUnits < minimumNaturalUnits) continue;
          }

          const firstLevel = first.level ?? target.targetLevel;
          const secondLevel = second.level ?? target.targetLevel;
          const thirdLevel = third.level ?? target.targetLevel;
          const minimumLevel = Math.min(firstLevel, secondLevel, thirdLevel);
          const maximumLevel = Math.max(firstLevel, secondLevel, thirdLevel);
          const levelRangeLowerBound = Math.max(0, (target.targetLevel < minimumLevel
            ? minimumLevel - target.targetLevel
            : target.targetLevel > maximumLevel ? target.targetLevel - maximumLevel : 0) - 0.0000005);
          if (secondPlaceScore !== undefined &&
              levelRangeLowerBound > secondPlaceScore + 0.000000001) continue;

          const firstVector = reflectionVectors[firstIndex] ?? [];
          const secondVector = reflectionVectors[secondIndex] ?? [];
          const thirdVector = reflectionVectors[thirdIndex] ?? [];
          const vectorLowerBound = Math.max(
            0,
            Math.sqrt(triangleDistanceSquared(firstVector, secondVector, thirdVector)) -
              Math.sqrt(REFLECTION_AXES.length) * 0.0000005,
          );
          const minimumIntensity = Math.min(
            intensityValues[firstIndex] ?? 0,
            intensityValues[secondIndex] ?? 0,
            intensityValues[thirdIndex] ?? 0,
          );
          const maximumIntensity = Math.max(
            intensityValues[firstIndex] ?? 0,
            intensityValues[secondIndex] ?? 0,
            intensityValues[thirdIndex] ?? 0,
          );
          const intensityLowerBound = Math.max(0,
            target.reflectionIntensity < minimumIntensity
              ? minimumIntensity - target.reflectionIntensity - 0.0000005
              : target.reflectionIntensity > maximumIntensity
                ? target.reflectionIntensity - maximumIntensity - 0.0000005
                : 0,
          );
          const reflectionLowerBound = Math.max(0,
            vectorLowerBound + intensityLowerBound - 0.000002);
          if (secondPlaceScore !== undefined &&
              reflectionLowerBound > secondPlaceScore + 0.000000001) continue;

          for (let firstUnits = 1; firstUnits < stepUnits - 1; firstUnits += 1) {
            for (let secondUnits = 1; secondUnits < stepUnits - firstUnits; secondUnits += 1) {
              const thirdUnits = stepUnits - firstUnits - secondUnits;
              if (thirdUnits <= 0) continue;
              if (minimumNaturalUnits > 0) {
                const naturalUnits =
                  (firstNatural ? firstUnits : 0) +
                  (secondNatural ? secondUnits : 0) +
                  (thirdNatural ? thirdUnits : 0);
                if (naturalUnits < minimumNaturalUnits) continue;
              }

              if (secondPlaceScore !== undefined) {
                const weightedLevelSum = firstNatural
                  ? firstLevel * (firstUnits / 2) + secondLevel * (secondUnits / 2) + thirdLevel * (thirdUnits / 2)
                  : secondNatural
                    ? secondLevel * (secondUnits / 2) + firstLevel * (firstUnits / 2) + thirdLevel * (thirdUnits / 2)
                    : thirdNatural
                      ? thirdLevel * (thirdUnits / 2) + firstLevel * (firstUnits / 2) + secondLevel * (secondUnits / 2)
                      : firstLevel * (firstUnits / 2) + secondLevel * (secondUnits / 2) + thirdLevel * (thirdUnits / 2);
                const lowerBound = rounded(Math.abs(rounded(weightedLevelSum / target.totalGrams) - target.targetLevel));
                if (lowerBound + reflectionLowerBound > secondPlaceScore + 0.000000001) continue;
              }

              const firstGrams = firstUnits / 2;
              const secondGrams = secondUnits / 2;
              const thirdGrams = thirdUnits / 2;
              const components: NumericMixComponent[] = firstNatural
                ? [
                    { shadeCode: first.code, grams: firstGrams },
                    { shadeCode: second.code, grams: secondGrams },
                    { shadeCode: third.code, grams: thirdGrams },
                  ]
                : secondNatural
                  ? [
                      { shadeCode: second.code, grams: secondGrams },
                      { shadeCode: first.code, grams: firstGrams },
                      { shadeCode: third.code, grams: thirdGrams },
                    ]
                  : thirdNatural
                    ? [
                        { shadeCode: third.code, grams: thirdGrams },
                        { shadeCode: first.code, grams: firstGrams },
                        { shadeCode: second.code, grams: secondGrams },
                      ]
                    : [
                        { shadeCode: first.code, grams: firstGrams },
                        { shadeCode: second.code, grams: secondGrams },
                        { shadeCode: third.code, grams: thirdGrams },
                      ];
              const candidate = makeCandidate(components, byCode, target);
              if (bestTriple === undefined || compareCandidates(candidate, bestTriple, byCode) < 0) {
                secondTriple = bestTriple;
                bestTriple = candidate;
              } else if (secondTriple === undefined || compareCandidates(candidate, secondTriple, byCode) < 0) {
                secondTriple = candidate;
              }

              if (firstOverall === undefined || compareCandidates(candidate, firstOverall, byCode) < 0) {
                secondOverall = firstOverall;
                firstOverall = candidate;
              } else if (secondOverall === undefined || compareCandidates(candidate, secondOverall, byCode) < 0) {
                secondOverall = candidate;
              }
              secondPlaceScore = secondOverall?.score;
            }
          }
        }
      }
    }
    if (bestTriple !== undefined) candidates.push(bestTriple);
    if (secondTriple !== undefined) candidates.push(secondTriple);
  }

  candidates.sort((left, right) => compareCandidates(left, right, byCode));
  return { candidates };
}

export { makeCandidate as evaluateNumericMixCandidate };
