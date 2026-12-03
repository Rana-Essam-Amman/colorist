import { oppositeFamily, type ColorFamily } from "./colorist-color-model";

export type PrimaryColor = "BLUE" | "YELLOW" | "RED";
export type CorrectorColor = PrimaryColor | "GREEN" | "ORANGE" | "VIOLET";

export interface CorrectorMixResult {
  status: "ANALYZED" | "UNKNOWN";
  result: "GREEN" | "ORANGE" | "VIOLET" | "NEUTRAL_BROWN" | "MIXED";
  neutralizationConflict: boolean;
  explanation: string;
}

export function analyzeCorrectorMix(
  colors: readonly CorrectorColor[],
  neutralBrownGoal: boolean,
): CorrectorMixResult {
  if (colors.length === 0) {
    return { status: "UNKNOWN", result: "MIXED", neutralizationConflict: false, explanation: "لم تُدخل ألوان المصححات." };
  }
  const unique = [...new Set(colors)];
  const primaries = new Set(unique.filter((color): color is PrimaryColor =>
    color === "BLUE" || color === "YELLOW" || color === "RED"));
  if (primaries.size === 3) {
    return {
      status: "ANALYZED",
      result: "NEUTRAL_BROWN",
      neutralizationConflict: false,
      explanation: "الألوان الأساسية الثلاثة تنتج بنيّاً محايداً وفق نظرية المزج العامة.",
    };
  }
  const pairs: ReadonlyArray<readonly [PrimaryColor, PrimaryColor, CorrectorColor]> = [
    ["BLUE", "YELLOW", "GREEN"],
    ["RED", "YELLOW", "ORANGE"],
    ["BLUE", "RED", "VIOLET"],
  ];
  const pair = pairs.find(([first, second]) => primaries.has(first) && primaries.has(second));
  const hasOpposites = unique.some((color) =>
    unique.some((other) => other !== color && oppositeFamily(color as ColorFamily) === other));
  return {
    status: "ANALYZED",
    result: pair === undefined ? "MIXED" : pair[2],
    neutralizationConflict: hasOpposites && !neutralBrownGoal,
    explanation: hasOpposites && !neutralBrownGoal
      ? "Neutralization Conflict: يوجد زوج متقابل دون أن يكون الهدف بنيّاً محايداً."
      : pair === undefined ? "المزيج لا يطابق زوجاً ثانوياً محدداً في النظرية العامة."
        : `المزيج الثنائي ينتج ${pair[2]} وفق نظرية المزج العامة.`,
  };
}

export function selectOppositeCorrector(unwanted: ColorFamily): CorrectorColor | null {
  const opposite = oppositeFamily(unwanted);
  return opposite === "BLUE" || opposite === "GREEN" || opposite === "VIOLET" ||
    opposite === "RED" || opposite === "ORANGE" || opposite === "YELLOW"
    ? opposite
    : null;
}

export function crazyColorCode(color: CorrectorColor): string | null {
  const codes: Partial<Record<CorrectorColor, string>> = {
    BLUE: "01",
    GREEN: "02",
    YELLOW: "03",
    VIOLET: "07",
  };
  return codes[color] ?? null;
}
