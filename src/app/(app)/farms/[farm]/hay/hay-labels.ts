import type { EventType, Farm, HayCut, HayProduct } from "@/lib/api";

import { addDays, endDay, startDay } from "../fields/activities/activity-types";

export type Thresholds = Pick<
  Farm,
  | "rake_moisture"
  | "hay_bale_moisture"
  | "haylage_min_moisture"
  | "haylage_max_moisture"
>;

/** Each stage's letter in the cut grid, its name, and the past tense the detail uses. */
export const STAGES: Partial<
  Record<EventType, { key: string; name: string; done: string }>
> = {
  cutting: { key: "M", name: "Mowing", done: "Mown" },
  tedding: { key: "T", name: "Tedding", done: "Tedded" },
  raking: { key: "R", name: "Raking", done: "Raked" },
  baling: { key: "B", name: "Baling", done: "Baled" },
  wrapping: { key: "W", name: "Wrapping", done: "Wrapped" },
  hauling: { key: "H", name: "Hauling", done: "Hauled" },
};

export const PRODUCT_LABELS: Record<HayProduct, string> = {
  hay: "Hay",
  haylage: "Haylage",
};

export const STATUS_LABELS: Record<HayCut["status"], string> = {
  planned: "Planned",
  in_progress: "In progress",
  done: "Done",
};

/** When a stage of `product` is due, as the farm's moisture thresholds put it. */
export function stageRule(
  stage: EventType,
  product: HayProduct,
  thresholds: Thresholds,
) {
  const haylage = `${thresholds.haylage_min_moisture}–${thresholds.haylage_max_moisture} %`;
  switch (stage) {
    case "cutting":
      return "Start after the dew";
    case "tedding":
      return "Morning after mowing";
    case "raking":
      return product === "hay"
        ? `When under ${thresholds.rake_moisture} %`
        : "Before it dries past haylage";
    case "baling":
      return product === "hay"
        ? `At ${thresholds.hay_bale_moisture} % or less`
        : `At ${haylage}`;
    case "wrapping":
      return "Within 2 h of baling";
    case "hauling":
      return "Same evening";
    default:
      return "";
  }
}

/** The moisture target a cut is drying towards: under it, it can be baled. */
export function baleTarget(product: HayProduct, thresholds: Thresholds) {
  return product === "hay"
    ? thresholds.hay_bale_moisture
    : thresholds.haylage_max_moisture;
}

export function targetLabel(product: HayProduct, thresholds: Thresholds) {
  return product === "hay"
    ? `Bale at ${thresholds.hay_bale_moisture} % or less`
    : `Wrap at ${thresholds.haylage_min_moisture}–${thresholds.haylage_max_moisture} %`;
}

/** "Good · 17 %" when baled dry enough for the product, else a warning. */
export function baleQuality(
  moisture: string | null,
  product: HayProduct | null,
  thresholds: Thresholds,
): { label: string; tone: "good" | "warn" | "plain" } {
  if (moisture === null || product === null)
    return { label: "Not measured", tone: "plain" };
  const percent = Number(moisture);
  const shown = `${trimNumber(percent)} %`;
  const fine =
    product === "hay"
      ? percent <= thresholds.hay_bale_moisture
      : percent >= thresholds.haylage_min_moisture &&
        percent <= thresholds.haylage_max_moisture;
  return fine
    ? { label: `Good · ${shown}`, tone: "good" }
    : { label: `Check · ${shown}`, tone: "warn" };
}

/** The day span the cut's work covers, from mowing to the last stage. */
export function cutSpan(cut: HayCut) {
  if (cut.stages.length === 0)
    return { from: cut.starts_on, to: cut.starts_on };
  return {
    from: cut.stages.map(startDay).sort()[0],
    to: cut.stages.map(endDay).sort().at(-1)!,
  };
}

/** Days from mowing to baling, once both are done. */
export function daysToBale(cut: HayCut) {
  const mown = cut.stages.find(
    (stage) => stage.event_type === "cutting" && stage.status === "done",
  );
  const baled = cut.stages.find(
    (stage) => stage.event_type === "baling" && stage.status === "done",
  );
  if (!mown || !baled) return null;
  return Math.round(
    (Date.parse(`${endDay(baled)}T00:00:00Z`) -
      Date.parse(`${startDay(mown)}T00:00:00Z`)) /
      86_400_000,
  );
}

export function trimNumber(value: number, places = 1) {
  return String(Number(value.toFixed(places)));
}

export function formatTonnes(value: number | null) {
  return value === null ? "—" : `${trimNumber(value)} t`;
}

/** "Thu 10 Sep". */
export function weekdayDay(day: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
}

/** "10 Sep". */
export function shortDay(day: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
}

export const todayIn = (timezone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());

export { addDays, endDay };

/** The same day `months` later, or the month's last day when it is shorter: 31 Jan + 1 is 28 Feb. */
export function addMonths(day: string, months: number) {
  const [year, month, date] = day.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const days = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(date, days));
  return first.toISOString().slice(0, 10);
}
