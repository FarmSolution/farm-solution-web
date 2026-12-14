import type { Crop, CropCategory, GrowingSeason, YieldUnit } from "@/lib/api";

export const CATEGORY_LABELS: Record<CropCategory, string> = {
  cereal: "Cereals",
  oilseed: "Oilseeds",
  legume: "Legumes",
  forage: "Forage",
  pasture: "Grassland",
  root: "Root crops",
  vegetable: "Vegetables",
  industrial: "Industrial",
  fallow: "Fallow",
  other: "Other",
};

export const SEASON_LABELS: Record<GrowingSeason, string> = {
  winter: "Winter",
  spring: "Spring",
  perennial: "Perennial",
};

export const YIELD_UNIT_LABELS: Record<YieldUnit, string> = {
  t: "t/ha",
  kg: "kg/ha",
  bale: "bales/ha",
  m3: "m³/ha",
};

export const SEEDING_UNITS = ["kg/ha", "seeds/ha", "plants/ha"];

// Muted hues that stay apart from each other and readable over satellite imagery.
export const CROP_PALETTE = [
  "#D4B46A",
  "#E3C14B",
  "#B8C45C",
  "#86B27A",
  "#5EA592",
  "#7FA8B8",
  "#A08ACB",
  "#C77A8F",
  "#E08A5A",
  "#CF9F78",
  "#C9B88A",
  "#A09A90",
  "#6F9BD1",
  "#D98F8F",
  "#9BB0A0",
  "#B59A6E",
  "#8FC1A9",
  "#D2A8D9",
  "#E6D08A",
  "#7E8C99",
];

const NO_COLOR = "#7E8C99";

export function cropColor(crop: Pick<Crop, "color">) {
  return crop.color ?? NO_COLOR;
}
