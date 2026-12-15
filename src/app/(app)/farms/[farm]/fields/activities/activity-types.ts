import type { EventType, FieldEvent, YieldRecord, YieldUnit } from "@/lib/api";

export const YIELD_UNIT_LABELS: Record<YieldUnit, string> = {
  t: "t",
  kg: "kg",
  bale: "bales",
  m3: "m³",
};

/** "120 bales", "5.8 t". */
export function formatYield(record: Pick<YieldRecord, "quantity" | "unit">) {
  const quantity = trimDecimal(record.quantity);
  const unit =
    record.unit === "bale" && quantity === "1"
      ? "bale"
      : YIELD_UNIT_LABELS[record.unit];
  return `${quantity} ${unit}`;
}

type Group = { label: string; color: string };

// The operation groups and colours of the timeline artboard.
export const ACTIVITY_GROUPS = {
  soil: { label: "Soil work", color: "#B39577" },
  sowing: { label: "Sowing", color: "#8BAE79" },
  protection: { label: "Crop protection", color: "#5799D0" },
  fertilising: { label: "Fertilising", color: "#A693D6" },
  water: { label: "Irrigation", color: "#5FB3C4" },
  harvest: { label: "Harvest & forage", color: "#D08A66" },
  survey: { label: "Survey & upkeep", color: "#8FA3B3" },
} satisfies Record<string, Group>;

type GroupId = keyof typeof ACTIVITY_GROUPS;

export const ACTIVITY_TYPES: Record<
  EventType,
  {
    label: string;
    group: GroupId;
    unit?: string;
    cuts?: true;
    /**
     * What the work yields: "bale" counts bales, "crop" measures in the crop's own unit
     * (tonnes of grain, m³ of silage…). Both can happen on one field in a season.
     */
    yields?: "bale" | "crop";
  }
> = {
  soil_preparation: { label: "Soil work", group: "soil" },
  sowing: { label: "Sowing", group: "sowing", unit: "kg/ha" },
  fertilizing: { label: "Fertilising", group: "fertilising", unit: "kg/ha" },
  spraying: { label: "Spraying", group: "protection", unit: "L/ha" },
  irrigation: { label: "Irrigation", group: "water", unit: "mm" },
  cutting: { label: "Cutting", group: "harvest", cuts: true },
  tedding: { label: "Tedding", group: "harvest", cuts: true },
  raking: { label: "Raking", group: "harvest", cuts: true },
  baling: { label: "Baling", group: "harvest", cuts: true, yields: "bale" },
  wrapping: { label: "Wrapping", group: "harvest", unit: "bales", cuts: true },
  hauling: { label: "Hauling", group: "harvest", unit: "loads", cuts: true },
  harvest: { label: "Harvest", group: "harvest", yields: "crop" },
  grazing: { label: "Grazing", group: "harvest" },
  observation: { label: "Observation", group: "survey" },
  other: { label: "Other", group: "survey" },
};

export function activityColor(type: EventType) {
  return ACTIVITY_GROUPS[ACTIVITY_TYPES[type].group].color;
}

export function activityLabel(
  event: Pick<FieldEvent, "title" | "event_type" | "cut_number">,
) {
  const label = event.title?.trim() || ACTIVITY_TYPES[event.event_type].label;
  return event.cut_number ? `${label} · cut ${event.cut_number}` : label;
}

/** "AN 34 % · 150 kg/ha · Ion D." */
export function activityDetail(event: FieldEvent) {
  const quantity = event.quantity
    ? `${trimDecimal(event.quantity)}${event.unit ? ` ${event.unit}` : ""}`
    : null;
  return [event.product, quantity, event.operator].filter(Boolean).join(" · ");
}

// Operations are whole days, stored at midnight UTC.
export const startDay = (event: Pick<FieldEvent, "occurred_at">) =>
  event.occurred_at.slice(0, 10);
export const endDay = (event: Pick<FieldEvent, "occurred_at" | "ends_at">) =>
  (event.ends_at ?? event.occurred_at).slice(0, 10);

export function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "02 Mar" or "02 Mar 2027". */
export function formatDay(day: string, withYear = false) {
  const [year, month, date] = day.split("-");
  return `${date} ${MONTHS[Number(month) - 1]}${withYear ? ` ${year}` : ""}`;
}

/** "02 – 04 Mar 2027", "28 Feb – 02 Mar 2027" or "02 Mar 2027". */
export function formatSpan(event: Pick<FieldEvent, "occurred_at" | "ends_at">) {
  const start = startDay(event);
  const end = endDay(event);
  if (start === end) return formatDay(start, true);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${sameMonth ? start.slice(8) : formatDay(start, start.slice(0, 4) !== end.slice(0, 4))} – ${formatDay(end, true)}`;
}

export function daysBetween(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

export function addDays(day: string, days: number) {
  const date = new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/** "150.000" from the API reads as "150". */
export function trimDecimal(value: string) {
  return value.includes(".") ? value.replace(/\.?0+$/, "") : value;
}
