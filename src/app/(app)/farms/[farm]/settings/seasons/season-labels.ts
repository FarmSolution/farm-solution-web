import type { SeasonStatus } from "@/lib/api";

export const SEASON_STATUS_LABELS: Record<SeasonStatus, string> = {
  planned: "Planned",
  active: "Active",
  closed: "Closed",
};

export const SEASON_STATUS_BADGES: Record<SeasonStatus, string> = {
  planned: "bg-warning-soft text-warning-ink",
  active: "bg-accent-soft text-accent-soft-ink",
  closed: "bg-neutral-soft text-neutral-ink",
};
