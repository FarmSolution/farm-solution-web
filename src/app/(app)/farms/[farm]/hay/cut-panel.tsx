"use client";

import { useEffect, useId, useState, useTransition } from "react";

import {
  changeCut,
  cutDetail,
  deleteCut,
  type CutChanges,
} from "@/actions/hay";
import {
  HAY_PRODUCTS,
  type BaleStore,
  type Farm,
  type HayCut,
  type HayCutDetail,
  type MoistureReading,
} from "@/lib/api";

import { BUTTON, ErrorLine, INPUT, LABEL, PRIMARY } from "./hay-dialog";
import {
  baleQuality,
  baleTarget,
  cutSpan,
  daysToBale,
  formatTonnes,
  PRODUCT_LABELS,
  shortDay,
  STAGES,
  STATUS_LABELS,
  targetLabel,
  trimNumber,
  weekdayDay,
  type Thresholds,
} from "./hay-labels";
import { StageDots } from "./hay-workspace";

export function CutPanel({
  farm,
  cut,
  stores,
  canManage,
  onDone,
  onDeleted,
}: {
  farm: Farm;
  cut: HayCut | null;
  stores: BaleStore[];
  canManage: boolean;
  onDone: (message: string) => void;
  onDeleted: () => void;
}) {
  const [detail, setDetail] = useState<HayCutDetail | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!cut) return;
    let live = true;
    cutDetail(farm.id, cut.id).then((result) => {
      if (live && result.ok) setDetail(result.value);
    });
    return () => {
      live = false;
    };
  }, [farm.id, cut]);

  if (!cut) {
    return (
      <aside
        aria-label="Cut details"
        className="flex w-[380px] min-h-0 flex-none flex-col items-center justify-center border-l border-line bg-raised p-6 text-center text-[12.5px] text-ink-subtle"
      >
        Choose a cut to see how it dried, who did each stage and what it made.
      </aside>
    );
  }

  const span = cutSpan(cut);
  const days = daysToBale(cut);
  const readings = detail?.id === cut.id ? detail.readings : [];
  const quality = baleQuality(cut.baled_moisture, cut.product, farm);
  const store = stores.find((candidate) => candidate.id === cut.bale_store_id);

  return (
    <aside
      aria-label="Cut details"
      className="flex w-[380px] min-h-0 flex-none flex-col overflow-auto border-l border-line bg-raised"
    >
      <div className="flex flex-col gap-1.5 border-b border-line py-3.5 pr-3.5 pl-[18px]">
        <p className="text-[11.5px] text-ink-subtle">
          {PRODUCT_LABELS[cut.product]} · {STATUS_LABELS[cut.status]}
          {cut.flexible_days > 0 && ` · ± ${cut.flexible_days} days`}
        </p>
        <h2 className="text-base font-semibold">
          {cut.field_name} · cut {cut.cut_number}
        </h2>
        <p className="text-[12.5px] text-ink-muted tabular-nums">
          {span.from === span.to
            ? weekdayDay(span.from)
            : `${shortDay(span.from)} – ${shortDay(span.to)}`}
          {cut.crop_name && ` · ${cut.crop_name}`} ·{" "}
          {trimNumber(Number(cut.area_hectares), 2)} ha
        </p>
        <StageDots cut={cut} />
      </div>

      <section className="flex flex-col gap-2 border-b border-line px-[18px] py-3.5">
        <div className="flex items-baseline gap-2">
          <h3 className="flex-1 text-[13px] font-semibold">Drying</h3>
          <span className="text-[11.5px] text-ink-subtle">
            {targetLabel(cut.product, farm)}
          </span>
        </div>
        <MoistureCurve
          readings={readings}
          product={cut.product}
          thresholds={farm}
        />
      </section>

      <dl className="grid grid-cols-3 gap-px border-b border-line bg-line tabular-nums">
        <PanelStat
          label="Made"
          value={formatTonnes(cut.tonnes)}
          note={
            cut.tonnes_per_hectare !== null
              ? `${trimNumber(cut.tonnes_per_hectare)} t/ha`
              : undefined
          }
        />
        <PanelStat
          label="Bales"
          value={cut.bales ? String(cut.bales) : "—"}
          note={store?.name}
        />
        <PanelStat
          label="Baled at"
          value={
            cut.baled_moisture !== null
              ? `${trimNumber(Number(cut.baled_moisture))} %`
              : "—"
          }
          note={
            days !== null
              ? `${days} ${days === 1 ? "day" : "days"} from mowing`
              : quality.tone === "plain"
                ? undefined
                : quality.label
          }
        />
      </dl>

      <section className="flex flex-col border-b border-line px-[18px] py-3.5">
        <h3 className="mb-1.5 text-[13px] font-semibold">Stages</h3>
        {cut.stages.length === 0 && (
          <p className="text-[12.5px] text-ink-subtle">No work linked yet.</p>
        )}
        <ol className="flex flex-col">
          {cut.stages.map((stage) => {
            const info = STAGES[stage.event_type];
            const done = stage.status === "done";
            return (
              <li
                key={stage.id}
                className="flex gap-2.5 border-b border-line-soft py-2 last:border-b-0"
              >
                <span
                  className={`mt-0.5 flex size-5 flex-none items-center justify-center rounded-full text-[10px] font-bold ${
                    done
                      ? "bg-accent text-on-accent"
                      : "border-[1.5px] border-dashed border-warning text-warning-ink"
                  }`}
                >
                  {info?.key ?? "·"}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-baseline gap-2 text-[12.5px]">
                    <span className="flex-1 font-medium">
                      {done
                        ? (info?.done ?? stage.event_type)
                        : `${info?.name ?? stage.event_type} · planned`}
                    </span>
                    <span className="text-ink-subtle tabular-nums">
                      {weekdayDay(stage.occurred_at.slice(0, 10))}
                    </span>
                  </span>
                  <span className="truncate text-[11.5px] text-ink-muted">
                    {[stage.operator, stage.machine]
                      .filter(Boolean)
                      .join(" · ") || "No operator or machine"}
                  </span>
                  {stage.notes && (
                    <span className="text-[11.5px] text-ink-subtle">
                      {stage.notes}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {cut.notes && !editing && (
        <p className="border-b border-line px-[18px] py-3 text-[12.5px] whitespace-pre-line text-ink-muted">
          {cut.notes}
        </p>
      )}

      {canManage &&
        (editing ? (
          <CutEditor
            key={`${cut.id}-${cut.starts_on}`}
            farmId={farm.id}
            cut={cut}
            stores={stores}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              onDone("Cut saved");
            }}
            onDeleted={() => {
              onDeleted();
              onDone(`${cut.field_name} cut ${cut.cut_number} deleted`);
            }}
          />
        ) : (
          <div className="flex gap-2 px-[18px] py-3.5">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className={BUTTON}
            >
              Edit cut
            </button>
          </div>
        ))}
    </aside>
  );
}

function CutEditor({
  farmId,
  cut,
  stores,
  onCancel,
  onSaved,
  onDeleted,
}: {
  farmId: number;
  cut: HayCut;
  stores: BaleStore[];
  onCancel: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const [startsOn, setStartsOn] = useState(cut.starts_on);
  const [product, setProduct] = useState(cut.product);
  const [flexible, setFlexible] = useState(cut.flexible_days > 0);
  const [store, setStore] = useState(
    cut.bale_store_id ? String(cut.bale_store_id) : "",
  );
  const [weight, setWeight] = useState(
    cut.bale_weight_kg ? String(cut.bale_weight_kg) : "",
  );
  const [notes, setNotes] = useState(cut.notes ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();
  const hasPlanned = cut.stages.some((stage) => stage.status === "planned");
  const started = cut.status !== "planned";

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      const changes: CutChanges = {
        flexible_days: flexible ? Math.max(cut.flexible_days, 3) : 0,
        bale_store_id: store ? Number(store) : null,
        bale_weight_kg: weight.trim() ? Number(weight) : null,
        notes: notes.trim() || null,
      };
      if (startsOn !== cut.starts_on) changes.starts_on = startsOn;
      if (product !== cut.product) changes.product = product;
      const result = await changeCut(farmId, cut.id, changes);
      if (result.ok) onSaved();
      else setMessage(result.message ?? "The cut couldn't be saved.");
    });

  const remove = () => {
    const sure = window.confirm(
      `Delete ${cut.field_name} cut ${cut.cut_number}? Its planned stages go too; work already done stays in the field record.`,
    );
    if (!sure) return;
    startTransition(async () => {
      const result = await deleteCut(farmId, cut.id);
      if (result.ok) onDeleted();
      else setMessage(result.message ?? "The cut couldn't be deleted.");
    });
  };

  return (
    <form
      className="flex flex-col gap-3 px-[18px] py-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-start`} className={LABEL}>
            Mow on
          </label>
          <input
            id={`${id}-start`}
            type="date"
            required
            value={startsOn}
            disabled={!hasPlanned}
            onChange={(event) => setStartsOn(event.target.value)}
            className={`${INPUT} tabular-nums disabled:opacity-60`}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-product`} className={LABEL}>
            Product
          </label>
          <select
            id={`${id}-product`}
            value={product}
            disabled={started}
            onChange={(event) =>
              setProduct(event.target.value as HayCut["product"])
            }
            className={`${INPUT} disabled:opacity-60`}
          >
            {HAY_PRODUCTS.map((candidate) => (
              <option key={candidate} value={candidate}>
                {PRODUCT_LABELS[candidate]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-store`} className={LABEL}>
            Store bales in
          </label>
          <select
            id={`${id}-store`}
            value={store}
            onChange={(event) => setStore(event.target.value)}
            className={INPUT}
          >
            <option value="">Not decided</option>
            {stores.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-weight`} className={LABEL}>
            Bale weight (kg)
          </label>
          <input
            id={`${id}-weight`}
            inputMode="numeric"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            className={`${INPUT} tabular-nums`}
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-[12.5px] text-ink-muted">
        <input
          type="checkbox"
          checked={flexible}
          onChange={(event) => setFlexible(event.target.checked)}
          className="m-0 size-4 accent-accent"
        />
        Allow a few days either way for the weather
      </label>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-notes`} className={LABEL}>
          Notes
        </label>
        <textarea
          id={`${id}-notes`}
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={`${INPUT} h-auto py-1.5`}
        />
      </div>
      {!hasPlanned && (
        <p className="text-[11.5px] text-ink-subtle">
          All its stages are done, so the date follows the work.
        </p>
      )}
      <ErrorLine message={message} />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={remove}
          disabled={pending}
          className="h-8 flex-none cursor-pointer rounded-md px-2 text-[12.5px] text-danger-ink hover:bg-danger-bg"
        >
          Delete cut
        </button>
        <span className="flex-1" />
        <button type="button" onClick={onCancel} className={BUTTON}>
          Cancel
        </button>
        <button type="submit" disabled={pending} className={PRIMARY}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

const CHART = {
  width: 340,
  height: 140,
  left: 28,
  right: 8,
  top: 10,
  bottom: 22,
};

/** Moisture over the drying days, against the line it has to get under. */
function MoistureCurve({
  readings,
  product,
  thresholds,
}: {
  readings: MoistureReading[];
  product: HayCut["product"];
  thresholds: Thresholds;
}) {
  const target = baleTarget(product, thresholds);
  if (readings.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-line-strong px-3 py-5 text-center text-[12px] text-ink-subtle">
        No moisture checks yet. Operators log them in the app while it dries.
      </p>
    );
  }

  const points = [...readings]
    .map((reading) => ({
      at: Date.parse(reading.taken_at),
      percent: Number(reading.percent),
    }))
    .sort((a, b) => a.at - b.at);
  const first = points[0].at;
  const last = Math.max(points.at(-1)!.at, first + 3_600_000);
  const top = Math.max(80, ...points.map((point) => point.percent));
  const plotWidth = CHART.width - CHART.left - CHART.right;
  const plotHeight = CHART.height - CHART.top - CHART.bottom;
  const x = (at: number) =>
    CHART.left + ((at - first) / (last - first)) * plotWidth;
  const y = (percent: number) => CHART.top + (1 - percent / top) * plotHeight;
  const path = points
    .map(
      (point, index) =>
        `${index ? "L" : "M"}${x(point.at)},${y(point.percent)}`,
    )
    .join(" ");
  const ticks = [0, 20, 40, 60, 80].filter((tick) => tick <= top);
  const day = (at: number) =>
    new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(
      at,
    );
  const latest = points.at(-1)!;

  return (
    <figure className="flex flex-col gap-1">
      <svg
        viewBox={`0 0 ${CHART.width} ${CHART.height}`}
        className="w-full"
        role="img"
        aria-label={`Moisture fell from ${trimNumber(points[0].percent)} % to ${trimNumber(latest.percent)} % over ${points.length} checks; the target is ${target} %.`}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={CHART.left}
              x2={CHART.width - CHART.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--color-line)"
              strokeWidth="1"
            />
            <text
              x={CHART.left - 6}
              y={y(tick) + 3.5}
              textAnchor="end"
              fontSize="10"
              fill="var(--color-ink-subtle)"
            >
              {tick}
            </text>
          </g>
        ))}
        <line
          x1={CHART.left}
          x2={CHART.width - CHART.right}
          y1={y(target)}
          y2={y(target)}
          stroke="var(--color-warning)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <text
          x={CHART.width - CHART.right}
          y={y(target) - 4}
          textAnchor="end"
          fontSize="10"
          fill="var(--color-warning-ink)"
        >
          {target} %
        </text>
        <path
          d={path}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2"
        />
        {points.map((point) => (
          <circle
            key={point.at}
            cx={x(point.at)}
            cy={y(point.percent)}
            r="3"
            fill="var(--color-accent)"
          />
        ))}
        <text
          x={CHART.left}
          y={CHART.height - 6}
          fontSize="10"
          fill="var(--color-ink-subtle)"
        >
          {day(first)}
        </text>
        <text
          x={CHART.width - CHART.right}
          y={CHART.height - 6}
          textAnchor="end"
          fontSize="10"
          fill="var(--color-ink-subtle)"
        >
          {day(last)}
        </text>
      </svg>
      <figcaption className="text-[11.5px] text-ink-subtle">
        Latest {trimNumber(latest.percent)} % · {points.length}{" "}
        {points.length === 1 ? "check" : "checks"}
      </figcaption>
    </figure>
  );
}

function PanelStat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="bg-raised px-3.5 py-2.5">
      <dt className="text-[11.5px] text-ink-subtle">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-semibold">{value}</dd>
      {note && <dd className="text-[11.5px] text-ink-subtle">{note}</dd>}
    </div>
  );
}
