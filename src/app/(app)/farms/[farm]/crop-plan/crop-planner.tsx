"use client";

import { useMemo, useState, useTransition } from "react";

import { saveCropPlan, type PlannedCrop } from "@/actions/crop-plan";
import { formatHectares } from "@/features/gis";
import type {
  Crop,
  Field,
  FieldSeasonRow,
  FieldYields,
  Season,
  SeasonStatus,
  YieldTotal,
  YieldUnit,
} from "@/lib/api";

import {
  checkRotation,
  isGrassland,
  VERDICT_ORDER,
  type PastSeason,
  type RotationCheck,
  type Verdict,
} from "./rotation";

export type HistorySeason = {
  season: Season;
  rows: FieldSeasonRow[];
  yields: FieldYields[];
};

type Plan = { crop_id: number | null; variety: string };
type PastCell = PastSeason & { variety: string | null; yield: string | null };

const STATUS: Record<SeasonStatus, { label: string; badge: string }> = {
  active: { label: "Active", badge: "bg-accent-soft text-accent-soft-ink" },
  planned: { label: "Planning", badge: "bg-warning-soft text-warning-ink" },
  closed: { label: "Archive", badge: "bg-neutral-soft text-neutral-ink" },
};
const VERDICT: Record<
  Verdict,
  { short: string; color: string; icon: string; legend?: string }
> = {
  ok: {
    short: "OK",
    color: "text-accent",
    icon: "m5 12 5 5L20 7",
    legend: "Good fit",
  },
  warn: {
    short: "Risk",
    color: "text-warning",
    icon: "M12 8v5M12 17h.01",
    legend: "Possible, with a risk",
  },
  bad: {
    short: "Rule",
    color: "text-danger-ink",
    icon: "M18 6 6 18M6 6l12 12",
    legend: "Breaks a rotation rule",
  },
  none: { short: "Pick", color: "text-ink-subtle", icon: "M5 12h14" },
};
const UNIT_LABELS: Record<YieldUnit, string> = {
  t: "t",
  kg: "kg",
  bale: "bales",
  m3: "m³",
};
const NO_CROP_COLOR = "#A09A90";
const EMPTY_COLOR = "var(--color-track)";
const BUTTON =
  "h-8 cursor-pointer rounded-md border border-line-strong px-3 text-[12.5px] font-medium hover:bg-selected";
const INPUT =
  "h-8 w-full min-w-0 rounded-md border border-line bg-canvas px-2 text-[12.5px] text-ink focus:border-focus focus:ring-3 focus:ring-focus/20 focus:outline-none";

const colorOf = (crop: Crop | null | undefined) =>
  crop?.color ?? NO_CROP_COLOR;
const tint = (color: string) =>
  `color-mix(in srgb, ${color} 14%, transparent)`;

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

/** Tonnes when the field has them, per hectare when its area was recorded. */
function yieldLabel(totals: YieldTotal[] | undefined) {
  const total = totals?.find((item) => item.unit === "t") ?? totals?.[0];
  if (!total) return null;
  const amount = (value: string) =>
    Number(value).toLocaleString("en-US", { maximumFractionDigits: 1 });
  return total.quantity_per_hectare
    ? `${amount(total.quantity_per_hectare)} ${UNIT_LABELS[total.unit]}/ha`
    : `${amount(total.quantity)} ${UNIT_LABELS[total.unit]}`;
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export function CropPlanner({
  farmId,
  season,
  fields,
  crops,
  rows,
  history,
}: {
  farmId: number;
  season: Season;
  fields: Field[];
  crops: Crop[];
  rows: FieldSeasonRow[];
  history: HistorySeason[];
}) {
  const saved = useMemo(() => byField(rows), [rows]);
  const [draft, setDraft] = useState<Map<number, Plan>>(() => new Map(saved));
  const [showYields, setShowYields] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const cropById = useMemo(
    () => new Map(crops.map((crop) => [crop.id, crop])),
    [crops],
  );
  const sortedFields = useMemo(
    () =>
      [...fields].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      ),
    [fields],
  );
  const [selectedId, setSelectedId] = useState<number | null>(
    () => sortedFields[0]?.id ?? null,
  );

  // Each field's crops in the earlier seasons, oldest first.
  const pastOf = useMemo(() => {
    const seasons = history.map(({ season, rows, yields }) => ({
      season,
      plans: byField(rows),
      yields: new Map(yields.map((item) => [item.field_id, item.yields])),
    }));
    return new Map(
      fields.map((field) => [
        field.id,
        seasons.map(({ season, plans, yields }): PastCell => {
          const plan = plans.get(field.id);
          return {
            seasonName: season.name,
            crop: plan?.crop_id ? (cropById.get(plan.crop_id) ?? null) : null,
            variety: plan?.variety || null,
            yield:
              yieldLabel(yields.get(field.id)) ??
              (season.status === "active" && plan?.crop_id ? "growing" : null),
          };
        }),
      ]),
    );
  }, [history, fields, cropById]);

  const planOf = (fieldId: number): Plan =>
    draft.get(fieldId) ?? { crop_id: null, variety: "" };
  const cropOf = (fieldId: number) => {
    const id = planOf(fieldId).crop_id;
    return id ? (cropById.get(id) ?? null) : null;
  };
  const checkOf = (fieldId: number): RotationCheck =>
    checkRotation(pastOf.get(fieldId) ?? [], cropOf(fieldId));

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

  const setPlan = (fieldId: number, patch: Partial<Plan>) =>
    setDraft((current) => {
      const next = new Map(current);
      const before = current.get(fieldId) ?? { crop_id: null, variety: "" };
      const plan = { ...before, ...patch };
      // A different crop does not keep the old crop's variety.
      if (patch.crop_id !== undefined && patch.crop_id !== before.crop_id)
        plan.variety = patch.variety ?? "";
      next.set(fieldId, plan);
      return next;
    });

  const previous = history.at(-1)?.season ?? null;
  const previousPlans = useMemo(
    () => byField(history.at(-1)?.rows ?? []),
    [history],
  );
  const copyable = (fieldId: number) => {
    const last = previousPlans.get(fieldId)?.crop_id;
    return (
      !planOf(fieldId).crop_id &&
      !!last &&
      cropById.get(last)?.archived === false
    );
  };
  const copyPrevious = () =>
    setDraft((current) => {
      const next = new Map(current);
      for (const field of fields)
        if (copyable(field.id)) next.set(field.id, previousPlans.get(field.id)!);
      return next;
    });

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await saveCropPlan(farmId, season.id, changes);
      // On success the page reloads the plan and this draft starts over from it.
      if (!result.ok) setMessage(result.message);
    });

  const exportPlan = () => {
    const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const header = [
      "Field",
      "Code",
      "Area (ha)",
      ...history.map(({ season }) => season.name),
      `Crop ${season.name}`,
      "Variety",
      "Rotation check",
    ];
    const lines = sortedFields.map((field) => [
      field.name,
      field.code ?? "",
      formatHectares(field.area_hectares),
      ...(pastOf.get(field.id) ?? []).map((past) => past.crop?.name ?? ""),
      cropOf(field.id)?.name ?? "",
      planOf(field.id).variety,
      checkOf(field.id).reason,
    ]);
    const csv = [header, ...lines]
      .map((line) => line.map(quote).join(","))
      .join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    link.download = `crop-plan-${season.name.replaceAll(/[^\w-]+/g, "-")}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (crops.length === 0 || fields.length === 0)
    return (
      <main className="flex min-w-0 flex-1 flex-col px-5 pt-[18px]">
        <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
          Crop rotation · {season.name}
        </h1>
        <p className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-center text-[12.5px] text-ink-subtle">
          {crops.length === 0
            ? "Add your crop types in Settings → Crop types first, then plan them here."
            : "No fields yet. Draw or import them on the Fields page, then plan their crops here."}
        </p>
      </main>
    );

  const verdicts = fields.map((field) => checkOf(field.id).verdict);
  const count = (verdict: Verdict) =>
    verdicts.filter((item) => item === verdict).length;
  const ready = count("bad") === 0 && count("none") === 0;
  const selected = fields.find((field) => field.id === selectedId) ?? null;

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-3.5 overflow-auto px-5 pt-[18px] pb-6 *:shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="min-w-[260px] flex-1">
            <h1 className="flex flex-wrap items-center gap-2 text-xl leading-[26px] font-semibold tracking-[-0.01em]">
              Crop rotation · plan {season.name}
              <span
                className={`rounded px-1.5 py-px text-[11px] font-medium tracking-normal ${STATUS[season.status].badge}`}
              >
                {STATUS[season.status].label}
              </span>
            </h1>
            <p className="mt-0.5 text-[12.5px] text-ink-subtle">
              Click a cell in the plan column. Each crop is checked against what
              grew on that field before.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-ink-muted">
            <input
              type="checkbox"
              checked={showYields}
              onChange={() => setShowYields((shown) => !shown)}
              className="accent-accent"
            />
            Show yields
          </label>
          {previous && fields.some((field) => copyable(field.id)) && (
            <button
              type="button"
              onClick={copyPrevious}
              title={`Fields without a crop get the crop and variety they had in ${previous.name}`}
              className={BUTTON}
            >
              Copy from {previous.name}
            </button>
          )}
          <button type="button" onClick={exportPlan} className={BUTTON}>
            Export plan
          </button>
          {changes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDraft(new Map(saved));
                setMessage(null);
              }}
              title={`Undo ${plural(changes.length, "unsaved change", "unsaved changes")}`}
              className="h-8 cursor-pointer rounded-md px-3 text-[12.5px] font-medium text-ink-muted hover:bg-selected"
            >
              Discard {changes.length}
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={pending || changes.length === 0}
            className={`h-8 cursor-pointer rounded-md px-3.5 text-[12.5px] font-semibold disabled:cursor-default ${
              changes.length === 0
                ? "bg-neutral-soft text-accent-soft-ink"
                : "bg-accent text-on-accent hover:bg-accent-hover"
            }`}
          >
            {pending
              ? "Saving…"
              : changes.length === 0
                ? "Plan saved"
                : ready
                  ? "Save plan"
                  : "Save draft"}
          </button>
        </div>
        {message && (
          <p
            role="alert"
            className="rounded-md border border-danger-line bg-danger-bg px-3 py-2 text-[12.5px] text-danger-ink"
          >
            {message}
          </p>
        )}

        <section className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
          <AreaShares
            fields={fields}
            history={history}
            pastOf={pastOf}
            season={season}
            cropOf={cropOf}
          />
          <PlanChecks
            fields={fields}
            pastOf={pastOf}
            cropOf={cropOf}
            count={count}
          />
        </section>

        <section className="overflow-x-auto rounded-lg border border-line">
          <div
            className="grid min-w-[760px]"
            style={{
              gridTemplateColumns: `200px repeat(${history.length}, minmax(0, 1fr)) minmax(0, 1.25fr)`,
            }}
          >
            <span className="border-b border-line bg-head px-3 py-2 text-[11.5px] font-medium text-ink-subtle">
              Field
            </span>
            {history.map(({ season: past }, index) => {
              const latest = index === history.length - 1;
              return (
                <span
                  key={past.id}
                  className={`border-b border-line px-2.5 py-2 text-[11.5px] font-medium tabular-nums ${latest ? "bg-selected text-ink" : "bg-head text-ink-subtle"}`}
                >
                  {past.name}
                  {past.status === "active" && " · current"}
                </span>
              );
            })}
            <span className="border-b border-line bg-warning-soft px-2.5 py-2 text-[11.5px] font-medium text-warning-ink tabular-nums">
              {season.name} · plan
            </span>

            {sortedFields.map((field) => {
              const on = field.id === selectedId;
              const crop = cropOf(field.id);
              const check = checkOf(field.id);
              const verdict = VERDICT[check.verdict];
              const past = pastOf.get(field.id) ?? [];
              const was = saved.get(field.id);
              const changed = changes.some(
                (change) => change.field_id === field.id,
              );
              const rowClass = `border-b border-line-soft ${on ? "bg-selected" : ""}`;
              return (
                <div key={field.id} className="contents">
                  <button
                    type="button"
                    onClick={() => setSelectedId(field.id)}
                    aria-pressed={on}
                    className={`${rowClass} flex min-w-0 cursor-pointer flex-col justify-center border-r px-3 py-2 text-left hover:bg-selected`}
                  >
                    <span className="truncate font-semibold">{field.name}</span>
                    <span className="truncate text-[11.5px] text-ink-subtle tabular-nums">
                      {formatHectares(field.area_hectares)} ha
                      {field.code && ` · ${field.code}`}
                    </span>
                  </button>
                  {past.map((cell, index) => (
                    <div
                      key={index}
                      className={`${rowClass} flex min-w-0 items-center px-2 py-1.5`}
                    >
                      <PastChip
                        cell={cell}
                        latest={index === past.length - 1}
                        showYield={showYields}
                      />
                    </div>
                  ))}
                  <div
                    className={`${rowClass} flex min-w-0 items-center bg-warning-soft/40 px-2 py-1.5`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(field.id)}
                      aria-label={`Choose crop for ${field.name} in ${season.name}`}
                      title={check.reason}
                      className={`flex h-10 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 text-left ${
                        on
                          ? "ring-2 ring-ink"
                          : crop
                            ? "border"
                            : "border-[1.5px] border-dashed border-warning text-warning-ink"
                      }`}
                      style={
                        crop
                          ? {
                              background: tint(colorOf(crop)),
                              borderColor: colorOf(crop),
                            }
                          : undefined
                      }
                    >
                      <span
                        className="size-2 flex-none rounded-sm"
                        style={{
                          background: crop ? colorOf(crop) : "transparent",
                        }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
                        {crop?.name ?? "Choose a crop"}
                        {changed && (
                          <span
                            className="ml-1.5 text-warning"
                            title={
                              was?.crop_id
                                ? "Changed, not saved yet"
                                : "New, not saved yet"
                            }
                          >
                            •
                          </span>
                        )}
                      </span>
                      <span
                        className={`flex flex-none items-center gap-1 text-[11px] font-semibold ${verdict.color}`}
                      >
                        <VerdictIcon path={verdict.icon} size={13} />
                        {verdict.short}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        <div className="flex flex-wrap gap-3.5 text-[11.5px] text-ink-subtle">
          {(["ok", "warn", "bad"] as const).map((verdict) => (
            <span key={verdict} className="flex items-center gap-1.5">
              <span className={VERDICT[verdict].color}>
                <VerdictIcon path={VERDICT[verdict].icon} size={12} />
              </span>
              {VERDICT[verdict].legend}
            </span>
          ))}
          <span>
            Rules follow each crop&apos;s category, set in Settings → Crop
            types.
          </span>
        </div>
      </main>

      {selected && (
        <CropPicker
          key={selected.id}
          field={selected}
          season={season}
          past={pastOf.get(selected.id) ?? []}
          crops={crops}
          plan={planOf(selected.id)}
          onPlan={(patch) => setPlan(selected.id, patch)}
        />
      )}
    </div>
  );
}

function PastChip({
  cell,
  latest,
  showYield,
}: {
  cell: PastCell;
  latest: boolean;
  showYield: boolean;
}) {
  if (!cell.crop)
    return <span className="px-2 text-[12px] text-ink-subtle">—</span>;
  const color = colorOf(cell.crop);
  return (
    <span
      title={cell.variety ? `${cell.crop.name} · ${cell.variety}` : undefined}
      className="flex h-9 min-w-0 flex-1 flex-col justify-center rounded-md border px-2"
      style={{
        background: tint(color),
        borderColor: latest ? color : "transparent",
      }}
    >
      <span className="flex items-center gap-1.5 overflow-hidden text-[12px] font-medium whitespace-nowrap">
        <span
          className="size-2 flex-none rounded-sm"
          style={{ background: color }}
          aria-hidden="true"
        />
        <span className="truncate">{cell.crop.name}</span>
      </span>
      {showYield && cell.yield && (
        <span className="truncate pl-3.5 text-[11px] text-ink-subtle tabular-nums">
          {cell.yield}
        </span>
      )}
    </span>
  );
}

/** Two stacked bars: how the area was split last season and how the plan splits it. */
function AreaShares({
  fields,
  history,
  pastOf,
  season,
  cropOf,
}: {
  fields: Field[];
  history: HistorySeason[];
  pastOf: Map<number, PastCell[]>;
  season: Season;
  cropOf: (fieldId: number) => Crop | null;
}) {
  const total = fields.reduce(
    (sum, field) => sum + Number(field.area_hectares),
    0,
  );
  const split = (crop: (field: Field) => Crop | null) => {
    const sums = new Map<number | null, { crop: Crop | null; ha: number }>();
    for (const field of fields) {
      const grown = crop(field);
      const sum = sums.get(grown?.id ?? null) ?? { crop: grown, ha: 0 };
      sum.ha += Number(field.area_hectares);
      sums.set(grown?.id ?? null, sum);
    }
    return [...sums.values()].sort(
      (a, b) => Number(!a.crop) - Number(!b.crop) || b.ha - a.ha,
    );
  };
  const previous = history.at(-1)?.season;
  const bars = [
    ...(previous
      ? [
          {
            label: previous.name,
            plan: false,
            parts: split((field) => pastOf.get(field.id)?.at(-1)?.crop ?? null),
          },
        ]
      : []),
    {
      label: `${season.name} · plan`,
      plan: true,
      parts: split((field) => cropOf(field.id)),
    },
  ];
  const planned = bars.at(-1)!.parts;

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line bg-raised px-3.5 py-3">
      {bars.map((bar) => (
        <div key={bar.label} className="flex items-center gap-2.5">
          <span
            className={`w-[104px] flex-none truncate text-[12px] tabular-nums ${bar.plan ? "font-semibold text-warning-ink" : "text-ink-subtle"}`}
          >
            {bar.label}
          </span>
          <span
            className="flex h-[18px] flex-1 gap-px overflow-hidden rounded"
            role="img"
            aria-label={`${bar.label}: ${bar.parts.map((part) => `${part.crop?.name ?? "not chosen"} ${formatHectares(part.ha)} ha`).join(", ")}`}
          >
            {bar.parts.map((part) => (
              <span
                key={part.crop?.id ?? "none"}
                title={`${part.crop?.name ?? "Not chosen"} · ${formatHectares(part.ha)} ha`}
                className="h-full"
                style={{
                  width: `${total ? (part.ha / total) * 100 : 0}%`,
                  background: part.crop ? colorOf(part.crop) : EMPTY_COLOR,
                }}
              />
            ))}
          </span>
        </div>
      ))}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 pl-[114px] text-[11.5px] text-ink-muted">
        {planned.map((part) => (
          <li
            key={part.crop?.id ?? "none"}
            className="flex items-center gap-1.5 tabular-nums"
          >
            <span
              className="size-[9px] rounded-sm"
              style={{
                background: part.crop ? colorOf(part.crop) : EMPTY_COLOR,
              }}
              aria-hidden="true"
            />
            {part.crop?.name ?? "Not chosen"} {formatHectares(part.ha)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Diversification across the arable land, plus a count of fields still needing attention. */
function PlanChecks({
  fields,
  pastOf,
  cropOf,
  count,
}: {
  fields: Field[];
  pastOf: Map<number, PastCell[]>;
  cropOf: (fieldId: number) => Crop | null;
  count: (verdict: Verdict) => number;
}) {
  const arable = fields.filter(
    (field) => !isGrassland(pastOf.get(field.id) ?? []),
  );
  const arableHa = arable.reduce(
    (sum, field) => sum + Number(field.area_hectares),
    0,
  );
  const byCrop = new Map<number, { crop: Crop; ha: number }>();
  for (const field of arable) {
    const crop = cropOf(field.id);
    if (!crop) continue;
    const sum = byCrop.get(crop.id) ?? { crop, ha: 0 };
    sum.ha += Number(field.area_hectares);
    byCrop.set(crop.id, sum);
  }
  const largest = [...byCrop.values()].sort((a, b) => b.ha - a.ha)[0];
  const largestShare = largest && arableHa ? (largest.ha / arableHa) * 100 : 0;
  const bad = count("bad");
  const warn = count("warn");
  const none = count("none");

  const checks: { verdict: Verdict; text: string }[] = [
    ...(arable.length > 0
      ? [
          {
            verdict: byCrop.size >= 3 ? ("ok" as const) : ("bad" as const),
            text: `${plural(byCrop.size, "crop", "crops")} on ${formatHectares(arableHa)} ha arable · at least 3 needed`,
          },
          {
            verdict: largestShare <= 75 ? ("ok" as const) : ("bad" as const),
            text: `Largest crop ${largest ? largest.crop.name.toLowerCase() : "—"} ${Math.round(largestShare)} % of arable · max 75 %`,
          },
        ]
      : []),
    {
      verdict: bad ? "bad" : warn ? "warn" : "ok",
      text: bad
        ? `${plural(bad, "field breaks", "fields break")} a rotation rule`
        : warn
          ? `${plural(warn, "field", "fields")} with a rotation risk`
          : "No rotation problems",
    },
    {
      verdict: none ? "warn" : "ok",
      text: none
        ? `${plural(none, "field still has", "fields still have")} no crop`
        : "Every field has a crop",
    },
  ];

  return (
    <div className="flex flex-col gap-[7px] rounded-lg border border-line bg-raised px-3.5 py-3">
      <h2 className="text-[12px] font-semibold text-ink-muted">Plan checks</h2>
      <ul className="flex flex-col gap-[7px]">
        {checks.map((check) => (
          <li
            key={check.text}
            className="flex items-start gap-[7px] text-[12px] leading-4"
          >
            <span className={`mt-px flex-none ${VERDICT[check.verdict].color}`}>
              <VerdictIcon path={VERDICT[check.verdict].icon} size={14} />
            </span>
            {check.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CropPicker({
  field,
  season,
  past,
  crops,
  plan,
  onPlan,
}: {
  field: Field;
  season: Season;
  past: PastCell[];
  crops: Crop[];
  plan: Plan;
  onPlan: (patch: Partial<Plan>) => void;
}) {
  const grassland = isGrassland(past);
  const previous = past.at(-1);
  const chosen = crops.find((crop) => crop.id === plan.crop_id) ?? null;
  const options = crops
    .filter((crop) => !crop.archived || crop.id === plan.crop_id)
    .map((crop) => ({ crop, check: checkRotation(past, crop) }))
    .sort(
      (a, b) =>
        VERDICT_ORDER[a.check.verdict] - VERDICT_ORDER[b.check.verdict] ||
        a.crop.name.localeCompare(b.crop.name),
    );

  return (
    <aside
      aria-label={`Choose crop for ${field.name}`}
      className="flex min-h-0 w-[380px] flex-none flex-col border-l border-line bg-raised"
    >
      <div className="border-b border-line px-[18px] pt-3.5 pb-3">
        <p className="text-[11.5px] text-ink-subtle tabular-nums">
          {formatHectares(field.area_hectares)} ha
          {field.code && ` · ${field.code}`}
          {grassland && " · grassland"}
        </p>
        <h2 className="mt-0.5 text-[17px] leading-[22px] font-semibold">
          {field.name}
        </h2>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-[18px] py-3.5">
        {past.length > 0 && (
          <section className="flex flex-col gap-1.5">
            <h3 className="text-[12px] font-semibold text-ink-muted">
              What grew here
            </h3>
            <ol className="overflow-hidden rounded-lg border border-line">
              {[...past].reverse().map((cell, index) => (
                <li
                  key={cell.seasonName}
                  className={`flex h-9 items-center gap-2.5 border-b border-line-soft px-3 last:border-b-0 ${index === 0 ? "bg-selected" : ""}`}
                >
                  <span
                    className={`w-[62px] flex-none truncate text-[12px] tabular-nums ${index === 0 ? "text-ink" : "text-ink-subtle"}`}
                  >
                    {cell.seasonName}
                  </span>
                  <span
                    className="size-[9px] flex-none rounded-sm"
                    style={{
                      background: cell.crop ? colorOf(cell.crop) : EMPTY_COLOR,
                    }}
                    aria-hidden="true"
                  />
                  <span
                    className={`min-w-0 flex-1 truncate ${index === 0 ? "font-semibold" : ""} ${cell.crop ? "" : "text-ink-subtle"}`}
                  >
                    {cell.crop?.name ?? "Nothing planned"}
                    {cell.variety && (
                      <span className="font-normal text-ink-subtle">
                        {" "}
                        · {cell.variety}
                      </span>
                    )}
                  </span>
                  <span className="flex-none text-[12px] text-ink-muted tabular-nums">
                    {cell.yield}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="flex flex-col gap-1.5">
          <div className="flex items-baseline gap-2">
            <h3 className="flex-1 text-[12px] font-semibold text-ink-muted">
              Crop for {season.name}
            </h3>
            {previous?.crop && (
              <span className="text-[11.5px] text-ink-subtle">
                after {previous.crop.name.toLowerCase()} ({previous.seasonName})
              </span>
            )}
          </div>
          <div role="radiogroup" aria-label={`Crop for ${field.name}`}>
            {options.map(({ crop, check }) => {
              const on = crop.id === plan.crop_id;
              const verdict = VERDICT[check.verdict];
              return (
                <button
                  key={crop.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onPlan({ crop_id: crop.id })}
                  className={`flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left ${on ? "border-accent bg-selected" : "border-transparent hover:bg-selected"}`}
                >
                  <span
                    className={`size-4 flex-none rounded-full ${on ? "border-[5px] border-accent" : "border-[1.5px] border-line-strong"}`}
                    aria-hidden="true"
                  />
                  <span
                    className="size-[9px] flex-none rounded-sm"
                    style={{ background: colorOf(crop) }}
                    aria-hidden="true"
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">
                      {crop.name}
                      {crop.archived && (
                        <span className="font-normal text-ink-subtle">
                          {" "}
                          · archived
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-[11.5px] leading-[15px] ${check.verdict === "ok" ? "text-ink-subtle" : verdict.color}`}
                    >
                      {check.reason}
                    </span>
                  </span>
                  <span className={`flex-none ${verdict.color}`}>
                    <VerdictIcon path={verdict.icon} size={15} />
                  </span>
                </button>
              );
            })}
          </div>
          {chosen && (
            <button
              type="button"
              onClick={() => onPlan({ crop_id: null })}
              className="self-start rounded-md px-2.5 py-1 text-[12px] text-ink-subtle hover:bg-selected hover:text-ink"
            >
              Clear the crop
            </button>
          )}
        </section>

        {chosen && (
          <section className="flex flex-col gap-1.5">
            <label
              htmlFor="planned-variety"
              className="text-[12px] font-semibold text-ink-muted"
            >
              Variety <span className="font-normal">(optional)</span>
            </label>
            <input
              id="planned-variety"
              value={plan.variety}
              onChange={(event) => onPlan({ variety: event.target.value })}
              list="planned-varieties"
              maxLength={255}
              className={INPUT}
            />
            <datalist id="planned-varieties">
              {chosen.varieties.map((variety) => (
                <option key={variety} value={variety} />
              ))}
            </datalist>
          </section>
        )}
      </div>
    </aside>
  );
}

function VerdictIcon({ path, size }: { path: string; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}
