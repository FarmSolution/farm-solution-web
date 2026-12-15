"use client";

import { useState } from "react";

import { Toast } from "@/components/app/toast";
import type {
  BaleStock,
  Farm,
  FarmRole,
  HayCut,
  HayField,
  HayOverview,
} from "@/lib/api";

import { BaleStockSection } from "./bale-stock";
import { CutPanel } from "./cut-panel";
import {
  formatTonnes,
  PRODUCT_LABELS,
  shortDay,
  STAGES,
  trimNumber,
} from "./hay-labels";
import { PlanDialog } from "./plan-dialog";
import { ThresholdsDialog } from "./thresholds-dialog";

export type FieldChoice = { id: number; name: string; area_hectares: string };

/** A season's days, or the calendar year when the farm has no seasons. */
export type SeasonWindow = { name: string; from: string; to: string };

const TEAL = "#5FB3A8";

export function HayWorkspace({
  farm,
  season,
  today,
  myRole,
  overview,
  stock,
  allFields,
}: {
  farm: Farm;
  season: SeasonWindow;
  today: string;
  myRole: FarmRole;
  overview: HayOverview;
  stock: BaleStock;
  allFields: FieldChoice[];
}) {
  const canManage = myRole === "owner" || myRole === "manager";
  // The page loads only the season's cuts, done and planned.
  const thisYear = overview.cuts;
  const canPlan = canManage && season.to >= today;

  const [selectedId, setSelectedId] = useState<number | null>(
    () => defaultCut(overview.cuts, today)?.id ?? null,
  );
  const [planning, setPlanning] = useState<number | "any" | null>(null);
  const [editingTargets, setEditingTargets] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const dismissToast = () => setToast(null);

  const rows = fieldRows(overview.fields, overview.cuts);
  const columns = Math.max(1, ...rows.map((row) => row.cuts.length));
  const selected = overview.cuts.find((cut) => cut.id === selectedId) ?? null;

  const haySum = (product: HayCut["product"]) =>
    thisYear
      .filter((cut) => cut.product === product)
      .reduce((total, cut) => total + (cut.tonnes ?? 0), 0);
  const hayArea = rows
    .filter((row) => row.cuts.length > 0)
    .reduce((total, row) => total + Number(row.field.area_hectares), 0);
  const nextCut = overview.cuts
    .filter((cut) => cut.status === "planned" && cut.starts_on >= today)
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0];
  const inStock = stock.stores.reduce((total, store) => total + store.bales, 0);

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-auto px-5 pt-[18px] pb-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="min-w-[260px] flex-1">
            <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
              Hay and forage
            </h1>
            <p className="mt-0.5 text-[12.5px] text-ink-subtle">
              {season.name} · every cut from mowing to the stack: drying,
              moisture, bales and where they are now.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingTargets(true)}
            className="h-8 cursor-pointer rounded-md border border-line-strong px-3 text-[12.5px] font-medium hover:bg-selected"
          >
            Moisture targets
          </button>
          {canPlan && (
            <button
              type="button"
              onClick={() => setPlanning("any")}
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
              Plan a cut
            </button>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line tabular-nums sm:grid-cols-5">
          <Stat
            label="Hay area"
            value={trimNumber(hayArea, 2)}
            unit={`ha · ${rows.filter((row) => row.cuts.length > 0).length} fields`}
          />
          <Stat
            label={`Cuts in ${season.name}`}
            value={String(thisYear.length)}
          />
          <Stat
            label="Hay made"
            value={trimNumber(haySum("hay"))}
            unit={
              haySum("haylage") > 0
                ? `t · + ${trimNumber(haySum("haylage"))} t haylage`
                : "t"
            }
          />
          <Stat label="Bales in stock" value={String(inStock)} />
          <Stat
            label="Next cut"
            value={nextCut ? shortDay(nextCut.starts_on) : "—"}
            unit={nextCut?.field_name}
            className="text-warning-ink"
          />
        </dl>

        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-sm font-semibold">Cuts by field</h2>
            <span className="flex flex-wrap items-center gap-2.5 text-[11.5px] text-ink-muted">
              <span className="flex items-center gap-1">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: TEAL }}
                />
                Done
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded-full border-[1.5px] border-dashed border-warning" />
                Planned
              </span>
              <span>M mow · T ted · R rake · B bale · W wrap · H haul</span>
            </span>
          </div>
          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-[12.5px] text-ink-subtle">
              No hay fields yet. Plan a cut, or log mowing on a field, and it
              shows here.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-line">
              <div
                className="grid min-w-[720px]"
                style={{
                  gridTemplateColumns: `190px repeat(${columns + (canPlan ? 1 : 0)}, minmax(0, 1fr))`,
                }}
              >
                <span className="border-b border-line bg-head px-3 py-2 text-[11.5px] font-medium text-ink-subtle">
                  Field
                </span>
                {Array.from({ length: columns }, (_, index) => (
                  <span
                    key={index}
                    className="border-b border-line bg-head px-2.5 py-2 text-[11.5px] font-medium text-ink-subtle"
                  >
                    Cut {index + 1}
                  </span>
                ))}
                {canPlan && (
                  <span className="border-b border-line bg-head px-2.5 py-2 text-[11.5px] font-medium text-warning-ink">
                    Next cut
                  </span>
                )}

                {rows.map(({ field, cuts }) => {
                  return (
                    <FieldRow
                      key={field.id}
                      field={field}
                      cuts={cuts}
                      columns={columns}
                      selectedId={selectedId}
                      onSelect={setSelectedId}
                      onPlan={canPlan ? () => setPlanning(field.id) : null}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <BaleStockSection
          farm={farm}
          stock={stock}
          canManage={canManage}
          canMove={myRole !== "viewer"}
          onDone={setToast}
        />
      </main>

      <CutPanel
        key={selected?.id ?? "none"}
        farm={farm}
        cut={selected}
        stores={stock.stores}
        canManage={canManage}
        onDone={setToast}
        onDeleted={() => setSelectedId(null)}
      />

      {planning !== null && (
        <PlanDialog
          farm={farm}
          today={today}
          season={season}
          hayFields={overview.fields}
          allFields={allFields}
          cuts={overview.cuts}
          stores={stock.stores}
          initialFieldId={
            planning === "any"
              ? (overview.fields[0]?.id ?? allFields[0]?.id ?? null)
              : planning
          }
          onClose={() => setPlanning(null)}
          onPlanned={(cut) => {
            setPlanning(null);
            setSelectedId(cut.id);
            setToast(
              `${cut.field_name} cut ${cut.cut_number} planned · ${cut.stages.length} tasks added`,
            );
          }}
        />
      )}
      {editingTargets && (
        <ThresholdsDialog
          farm={farm}
          canEdit={myRole === "owner"}
          onClose={() => setEditingTargets(false)}
          onSaved={() => {
            setEditingTargets(false);
            setToast("Moisture targets saved");
          }}
        />
      )}
      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}

function FieldRow({
  field,
  cuts,
  columns,
  selectedId,
  onSelect,
  onPlan,
}: {
  field: HayField;
  cuts: HayCut[];
  columns: number;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onPlan: (() => void) | null;
}) {
  const tonnes = cuts.reduce((total, cut) => total + (cut.tonnes ?? 0), 0);
  const bales = cuts.reduce((total, cut) => total + cut.bales, 0);
  const totals = [
    tonnes > 0 ? formatTonnes(tonnes) : null,
    bales > 0 ? `${bales} bales` : null,
  ].filter(Boolean);

  return (
    <>
      <div className="flex flex-col gap-[3px] border-r border-b border-line-soft p-3">
        <span className="flex items-center gap-2 font-semibold">
          <span
            className="size-[9px] rounded-sm"
            style={{ background: field.color ?? field.crop_color ?? TEAL }}
          />
          {field.name}
        </span>
        <span className="text-xs text-ink-subtle tabular-nums">
          {[field.crop_name, `${trimNumber(Number(field.area_hectares), 2)} ha`]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className="text-xs text-ink-muted tabular-nums">
          {totals.length ? totals.join(" · ") : "Nothing made yet"}
        </span>
      </div>
      {Array.from({ length: columns }, (_, index) => {
        const cut = cuts[index];
        return cut ? (
          <CutCell
            key={cut.id}
            cut={cut}
            selected={cut.id === selectedId}
            onSelect={() => onSelect(cut.id)}
          />
        ) : (
          <div
            key={`empty-${index}`}
            className="border-b border-l border-line-soft bg-sunken"
          />
        );
      })}
      {onPlan && (
        <button
          type="button"
          onClick={onPlan}
          className="flex cursor-pointer flex-col justify-center gap-1 border-b border-l border-line-soft p-2.5 text-left text-accent-soft-ink outline-1 -outline-offset-[6px] outline-accent outline-dashed hover:bg-accent-soft"
        >
          <span className="text-[12.5px] font-semibold">
            + Plan cut {cuts.length + 1}
          </span>
          <span className="text-xs text-ink-subtle">
            {cuts.some((cut) => cut.status === "planned")
              ? "Another after the planned one"
              : "Nothing planned yet"}
          </span>
        </button>
      )}
    </>
  );
}

function CutCell({
  cut,
  selected,
  onSelect,
}: {
  cut: HayCut;
  selected: boolean;
  onSelect: () => void;
}) {
  const planned = cut.status === "planned";
  const kind = planned ? "Planned" : PRODUCT_LABELS[cut.product];
  const line =
    cut.status === "done"
      ? [
          cut.tonnes_per_hectare !== null
            ? `${trimNumber(cut.tonnes_per_hectare)} t/ha`
            : null,
          cut.bales ? `${cut.bales} bales` : null,
          cut.baled_moisture !== null
            ? `${trimNumber(Number(cut.baled_moisture))} %`
            : null,
        ]
          .filter(Boolean)
          .join(" · ") || "Done"
      : cut.status === "in_progress"
        ? cut.latest_reading
          ? `Moisture ${trimNumber(Number(cut.latest_reading.percent))} %`
          : "In progress"
        : cut.flexible_days
          ? `± ${cut.flexible_days} days for the weather`
          : `${cut.stages.length} tasks planned`;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex cursor-pointer flex-col gap-1.5 border-b border-l border-line-soft p-2.5 text-left ${
        selected
          ? "bg-selected shadow-[inset_0_0_0_2px_var(--color-ink)]"
          : planned
            ? "bg-warning-soft/40 hover:bg-selected"
            : "hover:bg-selected"
      }`}
    >
      <span className="flex items-baseline gap-1.5">
        <span className="text-[12.5px] font-semibold tabular-nums">
          {shortDay(cut.starts_on)}
        </span>
        <span
          className={`text-[11px] ${planned ? "text-warning-ink" : cut.product === "haylage" ? "text-focus" : "text-ink-subtle"}`}
        >
          {kind}
        </span>
      </span>
      <StageDots cut={cut} />
      <span className="text-xs text-ink-muted tabular-nums">{line}</span>
    </button>
  );
}

export function StageDots({ cut }: { cut: HayCut }) {
  const seen = new Set<string>();
  const stages = cut.stages.filter((stage) => {
    if (!STAGES[stage.event_type] || seen.has(stage.event_type)) return false;
    seen.add(stage.event_type);
    return true;
  });
  return (
    <span className="flex gap-[3px]">
      {stages.map((stage) => {
        const done = cut.stages.some(
          (other) =>
            other.event_type === stage.event_type && other.status === "done",
        );
        const info = STAGES[stage.event_type]!;
        return (
          <span
            key={stage.event_type}
            title={info.name}
            className={`flex size-5 items-center justify-center rounded-full text-[10px] font-bold ${
              done
                ? "text-on-accent"
                : "border-[1.5px] border-dashed border-warning text-warning-ink"
            }`}
            style={done ? { background: TEAL } : undefined}
          >
            {info.key}
          </span>
        );
      })}
    </span>
  );
}

function Stat({
  label,
  value,
  unit,
  className = "",
}: {
  label: string;
  value: string;
  unit?: string;
  className?: string;
}) {
  return (
    <div className="bg-head px-3.5 py-2.5">
      <dt className="text-[11.5px] text-ink-subtle">{label}</dt>
      <dd className={`mt-0.5 text-lg font-semibold ${className}`}>
        {value}{" "}
        {unit && (
          <span className="text-xs font-normal text-ink-subtle">{unit}</span>
        )}
      </dd>
    </div>
  );
}

/** One row per hay field, with its cuts in mowing order. */
function fieldRows(fields: HayField[], cuts: HayCut[]) {
  return fields.map((field) => ({
    field,
    cuts: cuts
      .filter((cut) => cut.field_id === field.id)
      .sort((a, b) => a.starts_on.localeCompare(b.starts_on)),
  }));
}

/** The cut to open with: one under way, else the latest done, else the next planned. */
function defaultCut(cuts: HayCut[], today: string) {
  return (
    cuts.find((cut) => cut.status === "in_progress") ??
    [...cuts]
      .filter((cut) => cut.status === "done")
      .sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] ??
    cuts.find((cut) => cut.starts_on >= today) ??
    cuts[0]
  );
}
