"use client";

import { useMemo, useState, useTransition } from "react";

import { saveCropPlan, type PlannedCrop } from "@/actions/crop-plan";
import { formatHectares } from "@/features/gis";
import type {
  Crop,
  Field,
  FieldSeasonRow,
  Season,
  SeasonStatus,
} from "@/lib/api";
import { formatSeasonDates } from "@/lib/season-defaults";

type Plan = { crop_id: number | null; variety: string };

const STATUS: Record<SeasonStatus, { label: string; badge: string }> = {
  active: { label: "Active", badge: "bg-accent-soft text-accent-soft-ink" },
  planned: { label: "Planning", badge: "bg-warning-soft text-warning-ink" },
  closed: { label: "Archive", badge: "bg-neutral-soft text-neutral-ink" },
};
const NO_CROP_COLOR = "#A09A90";
const INPUT =
  "h-7 w-full min-w-0 rounded-md border border-line bg-raised px-2 text-[12.5px] text-ink focus:border-focus focus:ring-3 focus:ring-focus/20 focus:outline-none";

/** The first crop of each field when it grows several in the season. */
function byField(rows: FieldSeasonRow[]) {
  const plans = new Map<number, Plan>();
  for (const row of [...rows].sort((a, b) => a.sequence - b.sequence)) {
    if (!plans.has(row.field_id))
      plans.set(row.field_id, {
        crop_id: row.crop_id,
        variety: row.variety ?? "",
      });
  }
  return plans;
}

export function CropPlanner({
  farmId,
  season,
  previous,
  fields,
  crops,
  rows,
  previousRows,
}: {
  farmId: number;
  season: Season;
  previous: Season | null;
  fields: Field[];
  crops: Crop[];
  rows: FieldSeasonRow[];
  previousRows: FieldSeasonRow[];
}) {
  const saved = useMemo(() => byField(rows), [rows]);
  const before = useMemo(() => byField(previousRows), [previousRows]);
  const [draft, setDraft] = useState<Map<number, Plan>>(() => new Map(saved));
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkCrop, setBulkCrop] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const cropById = useMemo(
    () => new Map(crops.map((crop) => [crop.id, crop])),
    [crops],
  );
  const choices = crops.filter((crop) => !crop.archived);
  const planOf = (fieldId: number): Plan =>
    draft.get(fieldId) ?? { crop_id: null, variety: "" };

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...fields]
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      )
      .filter(
        (field) =>
          !needle ||
          [field.name, field.code].some((value) =>
            value?.toLowerCase().includes(needle),
          ),
      );
  }, [fields, query]);

  const changes: PlannedCrop[] = fields.flatMap((field) => {
    const now = planOf(field.id);
    const was = saved.get(field.id) ?? { crop_id: null, variety: "" };
    if (now.crop_id === was.crop_id && now.variety.trim() === was.variety)
      return [];
    return [
      {
        field_id: field.id,
        crop_id: now.crop_id,
        variety: now.crop_id ? now.variety.trim() || null : null,
      },
    ];
  });

  const totals = useMemo(() => {
    const sums = new Map<number | null, { hectares: number; count: number }>();
    for (const field of fields) {
      const crop = draft.get(field.id)?.crop_id ?? null;
      const sum = sums.get(crop) ?? { hectares: 0, count: 0 };
      sum.hectares += Number(field.area_hectares);
      sum.count += 1;
      sums.set(crop, sum);
    }
    return [...sums].sort(
      ([a, x], [b, y]) =>
        Number(a === null) - Number(b === null) || y.hectares - x.hectares,
    );
  }, [fields, draft]);

  const setPlan = (fieldId: number, patch: Partial<Plan>) =>
    setDraft((current) => {
      const next = new Map(current);
      const plan = { ...planOf(fieldId), ...patch };
      // A different crop does not keep the old crop's variety.
      if (
        patch.crop_id !== undefined &&
        patch.crop_id !== planOf(fieldId).crop_id
      )
        plan.variety = patch.variety ?? "";
      next.set(fieldId, plan);
      return next;
    });

  const copyPrevious = () =>
    setDraft((current) => {
      const next = new Map(current);
      for (const field of fields) {
        const last = before.get(field.id);
        if (
          !next.get(field.id)?.crop_id &&
          last?.crop_id &&
          cropById.get(last.crop_id) &&
          !cropById.get(last.crop_id)!.archived
        ) {
          next.set(field.id, { ...last });
        }
      }
      return next;
    });

  const applyBulk = () => {
    const crop_id = bulkCrop === "none" ? null : Number(bulkCrop);
    setDraft((current) => {
      const next = new Map(current);
      for (const id of selected) next.set(id, { crop_id, variety: "" });
      return next;
    });
    setSelected(new Set());
    setBulkCrop("");
  };

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await saveCropPlan(farmId, season.id, changes);
      // On success the page reloads the plan and this draft starts over from it.
      if (!result.ok) setMessage(result.message);
    });

  const allVisibleSelected =
    visible.length > 0 && visible.every((field) => selected.has(field.id));
  const copyable =
    previous &&
    fields.some(
      (field) => !planOf(field.id).crop_id && before.get(field.id)?.crop_id,
    );

  return (
    <main className="flex min-w-0 flex-1 flex-col">
      {/* Children must not shrink: the table should grow and scroll this column, not be clipped to it. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-6 pt-5 pb-6 *:shrink-0">
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
            Crop plan · {season.name}
          </h1>
          <span
            className={`rounded px-1.5 py-px text-[11px] font-medium ${STATUS[season.status].badge}`}
          >
            {STATUS[season.status].label}
          </span>
          <span className="text-xs text-ink-subtle tabular-nums">
            {formatSeasonDates(season)}
          </span>
          <span className="flex-1" />
          <span className="text-xs text-ink-subtle">
            Plan another season with the switcher in the header.
          </span>
        </header>

        {crops.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong p-6 text-center text-[12.5px] text-ink-subtle">
            Add your crop types in Settings → Crop types first, then plan them
            here.
          </p>
        ) : fields.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong p-6 text-center text-[12.5px] text-ink-subtle">
            No fields yet. Draw or import them on the Fields page, then plan
            their crops here.
          </p>
        ) : (
          <>
            <ul
              className="flex flex-wrap gap-1.5"
              aria-label="Planned area per crop"
            >
              {totals.map(([cropId, sum]) => {
                const crop = cropId === null ? null : cropById.get(cropId);
                return (
                  <li
                    key={cropId ?? "none"}
                    className="flex h-7 items-center gap-1.5 rounded-md border border-line bg-raised px-2 text-xs"
                  >
                    <span
                      className="size-2.5 rounded-sm"
                      style={{ background: crop?.color ?? NO_CROP_COLOR }}
                      aria-hidden="true"
                    />
                    <span className={crop ? "font-medium" : "text-ink-subtle"}>
                      {crop?.name ?? "No crop yet"}
                    </span>
                    <span className="text-ink-subtle tabular-nums">
                      {formatHectares(sum.hectares)} ha · {sum.count}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Filter fields"
                placeholder="Filter by name or code"
                className={`${INPUT} h-8 w-60`}
              />
              {copyable && (
                <button
                  type="button"
                  onClick={copyPrevious}
                  title={`Fields without a crop get the crop and variety they had in ${previous.name}`}
                  className="h-8 cursor-pointer rounded-md border border-line-strong bg-raised px-3 text-[12.5px] font-medium hover:bg-hover"
                >
                  Copy from {previous.name}
                </button>
              )}
              <span className="flex-1" />
              {selected.size > 0 && (
                <div className="flex items-center gap-2 rounded-md bg-accent-soft py-1 pr-1 pl-2.5 text-[12.5px] text-accent-soft-ink">
                  <span className="font-medium tabular-nums">
                    {selected.size} selected
                  </span>
                  <select
                    value={bulkCrop}
                    onChange={(event) => setBulkCrop(event.target.value)}
                    aria-label="Crop for the selected fields"
                    className={`${INPUT} w-44`}
                  >
                    <option value="">Set crop…</option>
                    {choices.map((crop) => (
                      <option key={crop.id} value={crop.id}>
                        {crop.name}
                      </option>
                    ))}
                    <option value="none">No crop</option>
                  </select>
                  <button
                    type="button"
                    onClick={applyBulk}
                    disabled={!bulkCrop}
                    className="h-7 cursor-pointer rounded-md bg-accent px-2.5 font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Apply
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(new Set())}
                    className="h-7 cursor-pointer rounded-md px-2 hover:bg-raised"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-line bg-raised">
              <table className="w-full text-[12.5px]">
                <thead className="bg-head text-left text-[11.5px] text-ink-muted">
                  <tr className="h-8 border-b border-line">
                    <th className="w-9 pl-3">
                      <input
                        type="checkbox"
                        aria-label="Select all shown fields"
                        checked={allVisibleSelected}
                        onChange={() =>
                          setSelected((current) => {
                            const next = new Set(current);
                            for (const field of visible) {
                              if (allVisibleSelected) next.delete(field.id);
                              else next.add(field.id);
                            }
                            return next;
                          })
                        }
                      />
                    </th>
                    <th className="px-2 font-medium">Field</th>
                    <th className="px-2 text-right font-medium">Area (ha)</th>
                    <th className="px-2 font-medium">
                      {previous ? `In ${previous.name}` : "Last season"}
                    </th>
                    <th className="w-[220px] px-2 font-medium">
                      Crop in {season.name}
                    </th>
                    <th className="w-[200px] px-2 pr-3 font-medium">Variety</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((field) => {
                    const plan = planOf(field.id);
                    const crop = plan.crop_id
                      ? cropById.get(plan.crop_id)
                      : null;
                    const last = before.get(field.id);
                    const lastCrop = last?.crop_id
                      ? cropById.get(last.crop_id)
                      : null;
                    const was = saved.get(field.id) ?? {
                      crop_id: null,
                      variety: "",
                    };
                    const changed =
                      plan.crop_id !== was.crop_id ||
                      plan.variety.trim() !== was.variety;
                    return (
                      <tr
                        key={field.id}
                        className={`h-10 border-b border-line-soft last:border-b-0 ${changed ? "bg-warning-soft/40" : ""}`}
                      >
                        <td className="pl-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${field.name}`}
                            checked={selected.has(field.id)}
                            onChange={() =>
                              setSelected((current) => {
                                const next = new Set(current);
                                if (next.has(field.id)) next.delete(field.id);
                                else next.add(field.id);
                                return next;
                              })
                            }
                          />
                        </td>
                        <td className="max-w-0 px-2">
                          <span className="block truncate font-medium">
                            {field.name}
                          </span>
                          {field.code && (
                            <span className="block truncate text-[11px] text-ink-subtle">
                              {field.code}
                            </span>
                          )}
                        </td>
                        <td className="px-2 text-right tabular-nums">
                          {formatHectares(field.area_hectares)}
                        </td>
                        <td className="px-2">
                          {lastCrop ? (
                            <span className="flex items-center gap-1.5 text-ink-muted">
                              <span
                                className="size-2 rounded-sm"
                                style={{
                                  background: lastCrop.color ?? NO_CROP_COLOR,
                                }}
                                aria-hidden="true"
                              />
                              {lastCrop.name}
                              {last?.variety && (
                                <span className="text-ink-subtle">
                                  · {last.variety}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-ink-subtle">—</span>
                          )}
                        </td>
                        <td className="px-2">
                          <span className="flex items-center gap-1.5">
                            <span
                              className="size-2.5 flex-none rounded-sm"
                              style={{
                                background: crop?.color ?? NO_CROP_COLOR,
                              }}
                              aria-hidden="true"
                            />
                            <select
                              value={plan.crop_id ?? ""}
                              onChange={(event) =>
                                setPlan(field.id, {
                                  crop_id: event.target.value
                                    ? Number(event.target.value)
                                    : null,
                                })
                              }
                              aria-label={`Crop on ${field.name} in ${season.name}`}
                              className={INPUT}
                            >
                              <option value="">No crop</option>
                              {crops
                                .filter(
                                  (option) =>
                                    !option.archived ||
                                    option.id === plan.crop_id,
                                )
                                .map((option) => (
                                  <option key={option.id} value={option.id}>
                                    {option.name}
                                  </option>
                                ))}
                            </select>
                          </span>
                        </td>
                        <td className="px-2 pr-3">
                          <input
                            value={plan.variety}
                            onChange={(event) =>
                              setPlan(field.id, { variety: event.target.value })
                            }
                            disabled={!crop}
                            list={crop ? `varieties-${crop.id}` : undefined}
                            aria-label={`Variety on ${field.name}`}
                            placeholder={crop ? "optional" : ""}
                            maxLength={255}
                            className={`${INPUT} disabled:opacity-50`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {crops.map((crop) => (
                <datalist key={crop.id} id={`varieties-${crop.id}`}>
                  {crop.varieties.map((variety) => (
                    <option key={variety} value={variety} />
                  ))}
                </datalist>
              ))}
            </div>
          </>
        )}
      </div>

      {(changes.length > 0 || message) && (
        <div className="flex flex-none items-center gap-3 border-t border-line bg-raised px-6 py-3">
          {message ? (
            <p role="alert" className="text-[12.5px] text-danger-ink">
              {message}
            </p>
          ) : (
            <p className="text-[12.5px] text-ink-muted tabular-nums">
              {changes.length} {changes.length === 1 ? "field" : "fields"}{" "}
              changed
            </p>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => {
              setDraft(new Map(saved));
              setMessage(null);
            }}
            className="h-8 cursor-pointer rounded-md px-3 text-[12.5px] font-medium text-ink-muted hover:bg-hover"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending || changes.length === 0}
            className="h-8 cursor-pointer rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save crop plan"}
          </button>
        </div>
      )}
    </main>
  );
}
