import type { MachineStatus, MachineSummary, MachineType } from "@/lib/api";

export const MACHINE_TYPE_LABELS: Record<MachineType, string> = {
  tractor: "Tractor",
  combine: "Combine",
  mower: "Mower",
  tedder: "Tedder",
  rake: "Rake",
  wrapper: "Wrapper",
  sprayer: "Sprayer",
  seed_drill: "Seed drill",
  spreader: "Spreader",
  tillage: "Tillage",
  baler: "Baler",
  trailer: "Trailer",
  loader: "Loader",
  vehicle: "Vehicle",
};

/** Stroke icon paths, drawn in a 24×24 box. */
export const MACHINE_TYPE_ICONS: Record<MachineType, string> = {
  tractor:
    "M3 4h9l1 7M4 11V4M18 5v6.6M10 11l11 .9-.8 6h-1M16 18h-5M12 15a5 5 0 1 1-10 0 5 5 0 0 1 10 0zM20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  combine:
    "M3 18h4l2-6h8l2 6h2M9 12V7h6v5M7 18a2 2 0 1 0 4 0M15 18a2 2 0 1 0 4 0",
  sprayer: "M8 3h8v4H8zM12 7v4M5 11h14v3H5zM7 14l-2 7M12 14v7M17 14l2 7",
  seed_drill: "M3 8h18v5H3zM6 13v6M10 13v6M14 13v6M18 13v6",
  spreader: "M6 3h12l-2 8H8zM8 11l-3 10M16 11l3 10M12 11v10",
  tillage: "M3 20h18M6 16l2-8h8l2 8M9 8V4h6v4",
  baler: "M4 8h16v10H4zM4 13h16M9 8v10M15 8v10",
  mower: "M3 18h18M5 18l3-6h8l3 6M8 12V8M16 12V8M6 8h12",
  tedder:
    "M12 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 4v3M12 17v3M4 12h3M17 12h3M6.3 6.3l2 2M15.7 15.7l2 2M6.3 17.7l2-2M15.7 8.3l2-2",
  rake: "M3 6h18M6 6v6M10 6v6M14 6v6M18 6v6M4 18c3-3 13-3 16 0",
  wrapper:
    "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M7 6.5l10 11M17 6.5l-10 11",
  trailer: "M2 14h16v4H2zM18 16h4M6 18a2 2 0 1 0 4 0M12 18a2 2 0 1 0 4 0",
  loader: "M3 17h10v-6H7l-2 3H3zM13 13h4l4-6M17 7l2-3M6 17a2 2 0 1 0 4 0",
  vehicle:
    "M5 17h14v-5l-2-5H7l-2 5zM5 12h14M7 17a2 2 0 1 0 4 0M13 17a2 2 0 1 0 4 0",
};

/** Machines that pull or carry implements, as opposed to the implements themselves. */
export const POWER_UNITS: MachineType[] = [
  "tractor",
  "combine",
  "loader",
  "vehicle",
];

export const METERED: Partial<Record<MachineType, "h" | "km">> = {
  tractor: "h",
  combine: "h",
  loader: "h",
  vehicle: "km",
};

/** Which size matters for the type: engine power, or working width. */
export function specOf(type: MachineType): "power" | "width" | null {
  if (type === "tractor") return "power";
  if (
    [
      "combine",
      "mower",
      "tedder",
      "rake",
      "sprayer",
      "seed_drill",
      "spreader",
      "tillage",
    ].includes(type)
  )
    return "width";
  return null;
}

export function hasTank(type: MachineType) {
  return type === "sprayer" || type === "spreader";
}

export const STATUS_LABELS: Record<MachineStatus, string> = {
  available: "Available",
  in_use: "In use",
  service_due: "Service due",
  out_of_service: "Out of service",
};

export const STATUS_BADGES: Record<MachineStatus, string> = {
  available: "bg-accent-soft text-accent-soft-ink",
  in_use: "bg-[#1F3347] text-[#8FB7DC]",
  service_due: "bg-warning-soft text-warning-ink",
  out_of_service: "bg-danger-bg text-danger-ink",
};

export const STATUS_ICONS: Record<MachineStatus, string> = {
  available: "M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3",
  in_use: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM10 8l6 4-6 4z",
  service_due:
    "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01",
  out_of_service:
    "M7.9 2h8.2L22 7.9v8.2L16.1 22H7.9L2 16.1V7.9zM12 8v4M12 16h.01",
};

export const GROUPS = [
  { key: "all", label: "All", shows: () => true },
  {
    key: "power",
    label: "Tractors",
    shows: (machine: MachineSummary) =>
      ["tractor", "combine", "loader"].includes(machine.machine_type),
  },
  {
    key: "implements",
    label: "Implements",
    shows: (machine: MachineSummary) =>
      ["sprayer", "seed_drill", "spreader", "tillage"].includes(
        machine.machine_type,
      ),
  },
  {
    key: "hay",
    label: "Hay and forage",
    shows: (machine: MachineSummary) =>
      ["mower", "tedder", "rake", "baler", "wrapper"].includes(
        machine.machine_type,
      ),
  },
  {
    key: "other",
    label: "Trailers and vehicles",
    shows: (machine: MachineSummary) =>
      machine.machine_type === "trailer" || machine.machine_type === "vehicle",
  },
  {
    key: "attention",
    label: "Needs attention",
    shows: (machine: MachineSummary) =>
      machine.status === "service_due" || machine.status === "out_of_service",
  },
] as const;

export type Group = (typeof GROUPS)[number]["key"];

export function formatNumber(value: number | string) {
  return Number(value).toLocaleString("en-GB").replace(/,/g, " ");
}

export function meterOf(machine: MachineSummary) {
  return machine.meter_unit && machine.meter_reading !== null
    ? `${formatNumber(machine.meter_reading)} ${machine.meter_unit}`
    : "—";
}

/** The line under a machine's name: its size, or its year. */
export function sizeOf(machine: MachineSummary) {
  const parts: string[] = [];
  if (machine.power_hp) parts.push(`${machine.power_hp} hp`);
  if (machine.working_width_m)
    parts.push(`${Number(machine.working_width_m)} m`);
  if (machine.capacity_l) parts.push(`${formatNumber(machine.capacity_l)} L`);
  if (parts.length === 0 && machine.year) parts.push(String(machine.year));
  return parts.join(" · ");
}

export function statusText(machine: MachineSummary) {
  if (machine.status === "service_due" && machine.service_left !== null)
    return machine.service_left > 0
      ? `Service in ${formatNumber(machine.service_left)} ${machine.meter_unit}`
      : "Service overdue";
  return STATUS_LABELS[machine.status];
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}

/** Days from today until a date; negative once it has passed. */
export function daysUntil(date: string) {
  const today = new Date();
  const start = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  return Math.round(
    (Date.parse(`${date.slice(0, 10)}T00:00:00Z`) - start) / 86_400_000,
  );
}
