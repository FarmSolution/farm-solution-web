import type { Season } from "@/lib/api";

/**
 * The next agricultural year (1 October to 30 September, as APIA declarations run) that has no season yet,
 * starting from the one today falls in. Call it from an event handler: it reads the clock.
 */
export function suggestSeason(seasons: Season[]) {
  const today = new Date();
  let year =
    today.getMonth() >= 9 ? today.getFullYear() : today.getFullYear() - 1;
  while (seasons.some((season) => season.starts_on.startsWith(`${year}-10`)))
    year++;

  return {
    name: `${year}/${String((year + 1) % 100).padStart(2, "0")}`,
    starts_on: `${year}-10-01`,
    ends_on: `${year + 1}-09-30`,
    // A new farm's first season is usually the one it is working in.
    status: seasons.some((season) => season.status === "active")
      ? ("planned" as const)
      : ("active" as const),
  };
}

export function formatSeasonDates(
  season: Pick<Season, "starts_on" | "ends_on">,
) {
  const format = (value: string) =>
    new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return `${format(season.starts_on)} – ${format(season.ends_on)}`;
}
