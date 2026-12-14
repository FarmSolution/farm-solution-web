import type { DayOverview, DayShift, DayVisit, RoutePoint } from "@/lib/api";

export type OperatorEntry = DayOverview["operators"][number];

export const STATUS = {
  open: { label: "Not logged", bg: "#3A3226", ink: "#E6C48A", dot: "#D5A85E" },
  logged: { label: "Logged", bg: "#26332D", ink: "#A9C79A", dot: "#8BAE79" },
  ignored: { label: "Not work", bg: "#2C3742", ink: "#B4BEC7", dot: "#8D9AA6" },
  passed: { label: "Passed through", bg: "#2C3742", ink: "#B4BEC7", dot: "#8D9AA6" },
} as const;

export function visitStatus(visit: DayVisit) {
  return visit.passed_through ? STATUS.passed : STATUS[visit.state];
}

/** Line colours for the machines of one day, in the order they were driven. */
export const SHIFT_COLORS = ["#5799D0", "#D08A66", "#B48EDB", "#6FC2B0"];
const OFF_SHIFT = "#8D9AA6";

export const today = (timezone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());

export function shiftDay(day: string, by: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, 10);
}

export const dayTitle = (day: string) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));

export function clock(at: string, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: timezone,
  }).format(new Date(at));
}

/** Minutes since the day's local midnight, held to the day for shifts that cross it. */
export function minuteOfDay(at: string, day: string, timezone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: timezone,
    })
      .formatToParts(new Date(at))
      .map((part) => [part.type, part.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  if (date < day) return 0;
  if (date > day) return 24 * 60;
  return Number(parts.hour) * 60 + Number(parts.minute);
}

export const minutesBetween = (from: string, to: string) =>
  Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60000));

/** "42 min", "1 h 18 min". */
export function duration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
}

/** "5 h 06", compact for totals. */
export function hours(minutes: number) {
  if (minutes === 0) return "—";
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}

export const workVisits = (visits: DayVisit[]) =>
  visits.filter((visit) => !visit.passed_through);

export const fieldMinutes = (visits: DayVisit[]) =>
  workVisits(visits).reduce(
    (sum, visit) => sum + minutesBetween(visit.started_at, visit.ended_at),
    0,
  );

export const openCount = (visits: DayVisit[]) =>
  workVisits(visits).filter((visit) => visit.state === "open").length;

export function operatorStatus(entry: OperatorEntry) {
  if (!entry.day && entry.shifts.length === 0)
    return { label: "No shift", bg: "#2C3742", ink: "#B4BEC7" };
  if (!entry.day)
    return { label: "Waiting for phone", bg: "#1F3347", ink: "#8FB7DC" };
  const open = openCount(entry.day.visits);
  if (open > 0)
    return { label: `${open} not logged`, bg: STATUS.open.bg, ink: STATUS.open.ink };
  if (workVisits(entry.day.visits).length === 0)
    return { label: "No field visits", bg: "#2C3742", ink: "#B4BEC7" };
  return { label: "All logged", bg: STATUS.logged.bg, ink: STATUS.logged.ink };
}

const EARTH_RADIUS_M = 6371000;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

function meters(a: RoutePoint, b: RoutePoint) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function kilometers(route: RoutePoint[]) {
  let total = 0;
  for (let i = 1; i < route.length; i++) total += meters(route[i - 1], route[i]);
  return total / 1000;
}

export function shiftAt(shifts: DayShift[], at: string) {
  const time = Date.parse(at);
  return shifts.findIndex(
    (shift) =>
      Date.parse(shift.started_at) <= time &&
      (shift.ended_at === null || time <= Date.parse(shift.ended_at)),
  );
}

export const shiftColor = (index: number) =>
  index < 0 ? OFF_SHIFT : SHIFT_COLORS[index % SHIFT_COLORS.length];

/** The route as lines, one per stretch on the same machine, coloured like the legend. */
export function routeLines(route: RoutePoint[], shifts: DayShift[]) {
  const lines: { color: string; points: RoutePoint[] }[] = [];
  for (const point of route) {
    const color = shiftColor(shiftAt(shifts, point.at));
    const last = lines.at(-1);
    if (last?.color === color) last.points.push(point);
    else lines.push({ color, points: last ? [last.points.at(-1)!, point] : [point] });
  }
  return lines.filter((line) => line.points.length > 1);
}

/** Where to pin a visit: the first position the phone kept on the field, if any. */
export function visitPosition(
  visit: DayVisit,
  route: RoutePoint[],
  centroid: [number, number] | null,
): [number, number] | null {
  const from = Date.parse(visit.started_at);
  const to = Date.parse(visit.ended_at);
  const point = route.find((p) => {
    const at = Date.parse(p.at);
    return at >= from && at <= to;
  });
  return point ? [point.lng, point.lat] : centroid;
}
