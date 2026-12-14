import type { Field, FieldStatus } from "@/lib/api";

export type WorkspaceField = Field & { crop: string | null };

export const STATUS_LABELS: Record<FieldStatus, string> = {
  active: "Active",
  fallow: "Fallow",
  retired: "Retired",
};

export const STATUS_BADGES: Record<FieldStatus, string> = {
  active: "bg-accent-soft text-accent-soft-ink",
  fallow: "bg-warning-soft text-warning-ink",
  retired: "bg-neutral-soft text-neutral-ink",
};

export const FIELD_COLORS = [
  "#D4B46A",
  "#B8C45C",
  "#CF9F78",
  "#86B27A",
  "#5EA592",
  "#A09A90",
  "#5799D0",
];
