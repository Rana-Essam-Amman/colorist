import catalog from "../../data/elgon/italy/moda-styling.catalog.json";

const shades = catalog.entries.filter(
  (entry) => entry.entryType === "shade" && typeof entry.depth === "number",
);
const naturalLevels = new Set(
  shades.filter((entry) => entry.family === "Naturals")
    .flatMap((entry) => typeof entry.depth === "number" ? [entry.depth] : []),
);

const familyLabels: Record<string, string> = {
  "Naturals": "طبيعي",
  "Intense Naturals": "طبيعي مكثف",
  "Ash": "رمادي",
  "Ash Pearl": "رمادي لؤلؤي",
  "Intense Gray": "رمادي مكثف",
  "Olive": "زيتوني",
  "Pearl": "لؤلؤي",
  "Golden Blondes": "أشقر ذهبي",
  "Golden Ash": "أشقر رمادي ذهبي",
  "Golden": "ذهبي",
  "Brown": "بني",
  "Beige Brown": "بني بيج",
  "Intense Brown": "بني مكثف",
  "Ash Brown": "بني رمادي",
  "Copper": "نحاسي",
  "Red": "أحمر",
  "Mahogany and Violet": "ماهوجني وبنفسجي",
  "Ultra Blondes": "أشقر فائق",
  "Toners": "تونر",
};

export const currentShadeOptions = shades.map((entry) => ({
  code: entry.code,
  label: `${entry.code} · ${familyLabels[entry.family] ?? entry.family}`,
}));

export const targetLevelOptions = Array.from({ length: 11 }, (_, index) => index + 1)
  .filter((level) => naturalLevels.has(level) && naturalLevels.has(level + 1))
  .flatMap((level) => [0.25, 0.5, 0.75].map((part) => (level + part).toFixed(2).replace(/0$/, "")));

const reflectionMap = new Map<string, string>();
for (const entry of shades) {
  const slash = entry.code.indexOf("/");
  const suffix = slash === -1 ? "" : entry.code.slice(slash);
  if (!reflectionMap.has(suffix)) reflectionMap.set(suffix, entry.family);
}

export const targetReflectionOptions = [...reflectionMap.entries()]
  .filter(([suffix]) => [...naturalLevels].some((level) =>
    catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === `${level}${suffix}`) &&
    catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === `${level + 1}${suffix}`),
  ))
  .sort(([left], [right]) => left.localeCompare(right, "en"))
  .map(([suffix, family]) => ({
    value: suffix || "NATURAL",
    label: suffix ? `${suffix.slice(1)} · ${familyLabels[family] ?? family}` : (familyLabels[family] ?? family),
  }));

export function catalogHasShade(code: string): boolean {
  return shades.some((entry) => entry.code === code);
}
