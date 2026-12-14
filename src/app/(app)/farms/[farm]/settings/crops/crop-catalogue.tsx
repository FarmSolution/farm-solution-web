"use client";

import { useCallback, useMemo, useState } from "react";

import { Toast } from "@/components/app/toast";
import { formatHectares } from "@/features/gis";
import type { Crop, CropCategory, CropUsage, CropUsages } from "@/lib/api";

import { CropEditor } from "./crop-editor";
import { CATEGORY_LABELS, cropColor, SEASON_LABELS } from "./crop-labels";

type Tab = "active" | "archived" | "all";
type Selection = number | "new" | null;

export function CropCatalogue({
  farmId,
  crops,
  usage,
}: {
  farmId: number;
  crops: Crop[];
  usage: CropUsages;
}) {
  const [tab, setTab] = useState<Tab>("active");
  const [category, setCategory] = useState<CropCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Selection>(
    () => crops.find((crop) => !crop.archived)?.id ?? null,
  );
  // A crop just saved, until the refreshed list includes it.
  const [saved, setSaved] = useState<Crop | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const usageById = useMemo(
    () => new Map(usage.crops.map((row) => [row.crop_id, row])),
    [usage],
  );
  const counts = {
    active: crops.filter((crop) => !crop.archived).length,
    archived: crops.filter((crop) => crop.archived).length,
    all: crops.length,
  };
  const categories = [...new Set(crops.map((crop) => crop.category))].sort(
    (a, b) =>
      Object.keys(CATEGORY_LABELS).indexOf(a) -
      Object.keys(CATEGORY_LABELS).indexOf(b),
  );

  const needle = query.trim().toLowerCase();
  const visible = crops.filter(
    (crop) =>
      (tab === "all" || crop.archived === (tab === "archived")) &&
      (category === "all" || crop.category === category) &&
      (!needle ||
        [crop.name, crop.local_name, crop.code].some((value) =>
          value?.toLowerCase().includes(needle),
        )),
  );

  const selectedCrop =
    typeof selected === "number"
      ? (crops.find((crop) => crop.id === selected) ??
        (saved?.id === selected ? saved : null))
      : null;

  const addCrop = () => {
    setTab("active");
    setCategory("all");
    setQuery("");
    setSelected("new");
  };
  const clearFilters = () => {
    setTab("all");
    setCategory("all");
    setQuery("");
  };

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-col gap-3 border-b border-line px-5 pt-[18px] pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="min-w-[240px] flex-1">
              <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
                Crop types
              </h1>
              <p className="mt-0.5 text-[12.5px] text-ink-subtle">
                The crops you can assign to fields. Colour is used on the map,
                in the legend and in reports.
              </p>
            </div>
            <button
              type="button"
              onClick={addCrop}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M12 5v14" />
              </svg>
              Add crop type
            </button>
          </div>

          {crops.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex h-[30px] w-60 items-center gap-2 rounded-md border border-line bg-sunken px-2 text-ink-subtle focus-within:border-focus">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Search crop types"
                  placeholder="Search name or code"
                  className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
                />
              </label>
              <div
                role="radiogroup"
                aria-label="Status"
                className="flex gap-0.5 rounded-md border border-line bg-sunken p-0.5"
              >
                {(
                  [
                    ["active", "Active"],
                    ["archived", "Archived"],
                    ["all", "All"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={tab === value}
                    onClick={() => setTab(value)}
                    className={`h-6 cursor-pointer rounded px-2.5 text-xs font-medium ${tab === value ? "bg-track text-ink" : "text-ink-muted hover:text-ink"}`}
                  >
                    {label}
                    <span className="ml-1.5 text-ink-subtle tabular-nums">
                      {counts[value]}
                    </span>
                  </button>
                ))}
              </div>
              <div
                role="radiogroup"
                aria-label="Category"
                className="flex flex-wrap gap-1"
              >
                {(["all", ...categories] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={category === value}
                    onClick={() => setCategory(value)}
                    className={`h-[26px] cursor-pointer rounded px-2.5 text-xs ${
                      category === value
                        ? "bg-accent-soft font-medium text-accent-soft-ink"
                        : "border border-line text-ink-muted hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {value === "all" ? "All" : CATEGORY_LABELS[value]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {crops.length === 0 ? (
            <Empty
              title="No crop types yet"
              body="List what you grow, with each crop's APIA code so imported parcels can be matched to it."
              action="Add crop type"
              onAction={addCrop}
            />
          ) : (
            <>
              <CropTable
                crops={visible}
                usage={usageById}
                season={usage.season?.name ?? null}
                selectedId={typeof selected === "number" ? selected : null}
                onSelect={setSelected}
              />
              {visible.length === 0 && (
                <Empty
                  title="No crop types match"
                  body="Try another name or code, or clear the filters."
                  action="Clear filters"
                  onAction={clearFilters}
                  secondary
                />
              )}
            </>
          )}
        </div>
      </main>

      {selected === "new" || selectedCrop ? (
        <CropEditor
          key={selected}
          farmId={farmId}
          crop={selectedCrop}
          usage={selectedCrop ? (usageById.get(selectedCrop.id) ?? null) : null}
          season={usage.season?.name ?? null}
          others={crops.filter(
            (crop) => crop.id !== selected && !crop.archived,
          )}
          onSaved={(crop, created) => {
            setSaved(crop);
            setSelected(crop.id);
            setToast(`${crop.name} ${created ? "added" : "saved"}`);
          }}
          onArchived={(crop) => {
            setSaved(crop);
            setToast(`${crop.name} ${crop.archived ? "archived" : "restored"}`);
          }}
          onCancel={() => setSelected(null)}
        />
      ) : (
        <aside
          aria-label="Edit crop type"
          className="hidden w-[380px] flex-none flex-col items-center justify-center gap-2 border-l border-line bg-raised p-6 text-center lg:flex"
        >
          <p className="font-semibold">No crop type selected</p>
          <p className="text-[12.5px] text-ink-subtle">
            Pick one from the list to edit it, or add a new one.
          </p>
        </aside>
      )}

      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}

function CropTable({
  crops,
  usage,
  season,
  selectedId,
  onSelect,
}: {
  crops: Crop[];
  usage: Map<number, CropUsage>;
  season: string | null;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const cell = "h-10 border-b border-line-soft px-2.5 whitespace-nowrap";

  return (
    <table className="w-full min-w-[760px] border-separate border-spacing-0 text-[12.5px]">
      <thead className="sticky top-0 z-10">
        <tr className="[&>th]:h-8 [&>th]:border-b [&>th]:border-line [&>th]:bg-sunken [&>th]:px-2.5 [&>th]:text-left [&>th]:text-[11.5px] [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-ink-subtle">
          <th scope="col" className="w-[26%]">
            Crop
          </th>
          <th scope="col" className="w-[9%]">
            Code
          </th>
          <th scope="col" className="w-[13%]">
            Category
          </th>
          <th scope="col" className="w-[11%]">
            Season
          </th>
          <th scope="col" className="w-[13%]">
            Varieties
          </th>
          <th scope="col" className="w-[16%] !text-right">
            {season ? `In use ${season}` : "In use"}
          </th>
          <th scope="col" className="w-[12%]">
            Status
          </th>
        </tr>
      </thead>
      <tbody>
        {crops.map((crop) => {
          const selected = crop.id === selectedId;
          const used = usage.get(crop.id);
          const dim = crop.archived ? "text-ink-subtle" : "";
          return (
            <tr
              key={crop.id}
              onClick={() => onSelect(crop.id)}
              className={`cursor-pointer ${selected ? "[&>td]:bg-track [&>td:first-child]:shadow-[inset_2px_0_0_var(--color-accent)]" : "hover:[&>td]:bg-selected"}`}
            >
              <td className={cell}>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(crop.id);
                  }}
                  aria-current={selected || undefined}
                  className="flex cursor-pointer items-center gap-2.5 text-left"
                >
                  <span
                    className="size-3.5 flex-none rounded-[3px]"
                    style={{ background: cropColor(crop) }}
                  />
                  <span className="flex flex-col">
                    <span className={`font-medium ${dim}`}>{crop.name}</span>
                    {crop.local_name && (
                      <span className="text-[11.5px] text-ink-subtle">
                        {crop.local_name}
                      </span>
                    )}
                  </span>
                </button>
              </td>
              <td className={`${cell} font-mono text-[11.5px] text-ink-muted`}>
                {crop.code ?? "—"}
              </td>
              <td className={`${cell} ${dim}`}>
                {CATEGORY_LABELS[crop.category]}
              </td>
              <td className={`${cell} ${dim}`}>
                {crop.growing_season ? SEASON_LABELS[crop.growing_season] : "—"}
              </td>
              <td className={`${cell} text-ink-muted tabular-nums`}>
                {crop.varieties.length
                  ? `${crop.varieties.length} ${crop.varieties.length === 1 ? "variety" : "varieties"}`
                  : "—"}
              </td>
              <td className={`${cell} text-right tabular-nums`}>
                {used?.fields ? (
                  `${used.fields} ${used.fields === 1 ? "field" : "fields"} · ${formatHectares(used.hectares)} ha`
                ) : (
                  <span className="text-ink-subtle">Not used</span>
                )}
              </td>
              <td className={cell}>
                <StatusBadge archived={crop.archived} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function StatusBadge({ archived }: { archived: boolean }) {
  return (
    <span
      className={`inline-flex h-5 items-center rounded px-[7px] text-[11.5px] font-medium ${
        archived
          ? "bg-neutral-soft text-neutral-ink"
          : "bg-accent-soft text-accent-soft-ink"
      }`}
    >
      {archived ? "Archived" : "Active"}
    </span>
  );
}

function Empty({
  title,
  body,
  action,
  onAction,
  secondary,
}: {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
  secondary?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      <p className="max-w-[320px] text-[12.5px] text-ink-subtle">{body}</p>
      <button
        type="button"
        onClick={onAction}
        className={`mt-1 h-7 cursor-pointer rounded-md px-2.5 text-xs ${
          secondary
            ? "border border-line-strong hover:bg-track"
            : "bg-accent font-semibold text-on-accent hover:bg-accent-hover"
        }`}
      >
        {action}
      </button>
    </div>
  );
}
