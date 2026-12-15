"use client";

import { useEffect, useId, useState, useTransition } from "react";

import { planCut, previewPlan, type HayResult } from "@/actions/hay";
import {
  HAY_PRODUCTS,
  type BaleStore,
  type Farm,
  type HayCut,
  type HayField,
  type HayProduct,
  type PlanPreview,
} from "@/lib/api";

import {
  BUTTON,
  ErrorLine,
  HayDialog,
  INPUT,
  LABEL,
  PRIMARY,
} from "./hay-dialog";
import {
  addDays,
  addMonths,
  endDay,
  PRODUCT_LABELS,
  shortDay,
  STAGES,
  stageRule,
  trimNumber,
  weekdayDay,
} from "./hay-labels";
import type { FieldChoice, SeasonWindow } from "./hay-workspace";

export function PlanDialog({
  farm,
  today,
  season,
  hayFields,
  allFields,
  cuts,
  stores,
  initialFieldId,
  onClose,
  onPlanned,
}: {
  farm: Farm;
  today: string;
  season: SeasonWindow;
  hayFields: HayField[];
  allFields: FieldChoice[];
  cuts: HayCut[];
  stores: BaleStore[];
  initialFieldId: number | null;
  onClose: () => void;
  onPlanned: (cut: HayCut) => void;
}) {
  const [fieldId, setFieldId] = useState(initialFieldId);
  const [product, setProduct] = useState<HayProduct>(
    () => lastCut(cuts, initialFieldId)?.product ?? "hay",
  );
  // Today, kept inside the season the page shows.
  const firstDay =
    today < season.from ? season.from : today > season.to ? season.to : today;
  const dayFor = (id: number | null) => {
    const after = nextAfter(cuts, id);
    if (!after || firstDay >= after.earliest) return firstDay;
    // Too early for the field's last cut: the suggested day after it.
    const suggested = [after.suggested, today, after.earliest].sort().at(-1)!;
    if (suggested <= season.to) return suggested;
    return after.earliest <= season.to ? after.earliest : firstDay;
  };
  const [startsOn, setStartsOn] = useState(() => dayFor(initialFieldId));
  const [flexible, setFlexible] = useState(true);
  const [storeChoice, setStoreChoice] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    key: string;
    result: HayResult<PlanPreview>;
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dateId = useId();
  const storeId = useId();
  const otherId = useId();

  const key = `${fieldId}|${product}|${startsOn}`;
  useEffect(() => {
    if (fieldId === null) return;
    let live = true;
    previewPlan(farm.id, fieldId, product, startsOn).then((result) => {
      if (!live) return;
      // Too early for the field's last cut: move to the suggested day after it.
      const earliest = result.ok ? result.value.earliest_starts_on : null;
      if (result.ok && earliest && startsOn < earliest) {
        const suggested = result.value.suggestion?.starts_on;
        const moved =
          suggested && suggested >= earliest && suggested <= season.to
            ? suggested
            : earliest;
        if (moved <= season.to) {
          setStartsOn(moved);
          return;
        }
      }
      setPreview({ key, result });
    });
    return () => {
      live = false;
    };
  }, [farm.id, fieldId, product, startsOn, key, season.to]);

  const loading = fieldId !== null && preview?.key !== key;
  const plan = preview?.result.ok ? preview.result.value : null;
  const planError =
    preview && !preview.result.ok
      ? (preview.result.message ?? "The plan couldn't be worked out.")
      : null;
  const clashes = plan?.stages.filter((stage) => stage.clash).length ?? 0;
  const earliest =
    plan?.earliest_starts_on ?? nextAfter(cuts, fieldId)?.earliest ?? null;
  const minDay = earliest && earliest > season.from ? earliest : season.from;
  /** The field's last cut has work until the season's end: no room for another. */
  const full = minDay > season.to;
  const allowed = (day: string) => day >= minDay && day <= season.to;
  const otherFields = allFields.filter(
    (field) => !hayFields.some((hay) => hay.id === field.id),
  );
  const store =
    storeChoice ?? (plan?.bale_store_id ? String(plan.bale_store_id) : "");

  const chooseField = (id: number) => {
    setFieldId(id);
    setStartsOn(dayFor(id));
    setStoreChoice(null);
    setProduct(lastCut(cuts, id)?.product ?? "hay");
  };

  const submit = () =>
    startTransition(async () => {
      if (!plan || fieldId === null) return;
      setMessage(null);
      const result = await planCut(farm.id, {
        field_id: fieldId,
        product,
        starts_on: plan.starts_on,
        flexible_days: flexible ? 3 : 0,
        bale_store_id: store ? Number(store) : null,
      });
      if (result.ok) onPlanned(result.value);
      else setMessage(result.message ?? "The cut couldn't be planned.");
    });

  return (
    <HayDialog
      title="Plan a cut"
      width={760}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <span className="flex-1 text-[12.5px] text-ink-subtle">
            {clashes > 0
              ? `${clashes} ${clashes === 1 ? "clash" : "clashes"} · you can still create it and swap machines later`
              : plan
                ? `${plan.stages.length} tasks will be added to the plan`
                : ""}
          </span>
          <button type="button" onClick={onClose} className={BUTTON}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!plan || full || loading || pending}
            className={PRIMARY}
          >
            {pending ? "Creating…" : "Create planned cut"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[230px_minmax(0,1fr)]">
        <div className="flex flex-col gap-1.5">
          <span className={LABEL} id={`${otherId}-label`}>
            Field
          </span>
          <div
            role="radiogroup"
            aria-labelledby={`${otherId}-label`}
            className="flex max-h-[300px] flex-col gap-1 overflow-auto"
          >
            {hayFields.map((field) => {
              const on = field.id === fieldId;
              const last = lastCut(cuts, field.id);
              return (
                <button
                  key={field.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => chooseField(field.id)}
                  className={`flex cursor-pointer flex-col items-start rounded-md px-2.5 py-1.5 text-left ${
                    on
                      ? "border-[1.5px] border-accent bg-accent-soft text-accent-soft-ink"
                      : "border border-line-strong hover:bg-selected"
                  }`}
                >
                  <span className="text-[13px] font-medium">{field.name}</span>
                  <span className="text-[11.5px] text-ink-subtle tabular-nums">
                    {trimNumber(Number(field.area_hectares), 2)} ha
                    {last
                      ? ` · cut ${last.cut_number} ${shortDay(last.starts_on)}`
                      : " · no cuts yet"}
                  </span>
                </button>
              );
            })}
          </div>
          {otherFields.length > 0 && (
            <>
              <label htmlFor={otherId} className={`${LABEL} mt-1.5`}>
                Another field
              </label>
              <select
                id={otherId}
                value={
                  otherFields.some((field) => field.id === fieldId)
                    ? String(fieldId)
                    : ""
                }
                onChange={(event) =>
                  event.target.value && chooseField(Number(event.target.value))
                }
                className={INPUT}
              >
                <option value="">Choose…</option>
                {otherFields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <span className={LABEL} id={`${dateId}-product`}>
                Product
              </span>
              <div
                role="radiogroup"
                aria-labelledby={`${dateId}-product`}
                className="flex h-8 rounded-md border border-line-strong p-0.5"
              >
                {HAY_PRODUCTS.map((candidate) => (
                  <button
                    key={candidate}
                    type="button"
                    role="radio"
                    aria-checked={candidate === product}
                    onClick={() => setProduct(candidate)}
                    className={`cursor-pointer rounded px-3 text-[12.5px] font-medium ${
                      candidate === product
                        ? "bg-accent-soft text-accent-soft-ink"
                        : "text-ink-muted hover:bg-selected"
                    }`}
                  >
                    {PRODUCT_LABELS[candidate]}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={dateId} className={LABEL}>
                Mow on
              </label>
              <input
                id={dateId}
                type="date"
                required
                min={minDay}
                max={season.to}
                value={startsOn}
                disabled={full}
                onChange={(event) =>
                  setStartsOn(
                    allowed(event.target.value) ? event.target.value : minDay,
                  )
                }
                className={`${INPUT} w-[150px] tabular-nums`}
              />
            </div>
            <label className="flex h-8 items-center gap-2 text-[12.5px] text-ink-muted">
              <input
                type="checkbox"
                checked={flexible}
                onChange={(event) => setFlexible(event.target.checked)}
                className="m-0 size-4 accent-accent"
              />
              Allow ± 3 days for the weather
            </label>
          </div>

          {plan?.suggestion && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-sunken px-3 py-2 text-[12.5px]">
              <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-accent-soft-ink">
                Suggested
              </span>
              <span className="font-medium tabular-nums">
                {weekdayDay(plan.suggestion.starts_on)}
              </span>
              <span className="flex-1 text-ink-subtle">
                {plan.suggestion.reason}
              </span>
              {!allowed(plan.suggestion.starts_on) ? (
                <span className="text-warning-ink">Outside this season</span>
              ) : (
                startsOn !== plan.suggestion.starts_on && (
                  <button
                    type="button"
                    onClick={() => setStartsOn(plan.suggestion!.starts_on)}
                    className="cursor-pointer text-accent-soft-ink underline-offset-2 hover:underline"
                  >
                    Use it
                  </button>
                )
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <span className={LABEL}>
              {plan
                ? `Cut ${plan.cut_number} · stages`
                : loading
                  ? "Working out the stages…"
                  : "Stages"}
            </span>
            {planError && <ErrorLine message={planError} />}
            {full && (
              <ErrorLine message="This field's last cut has work until the season ends, so there is no room for another cut in it." />
            )}
            {earliest && !full && (
              <p className="text-[12.5px] text-ink-subtle">
                The last cut has work until {weekdayDay(addDays(earliest, -1))},
                so this one starts after it.
              </p>
            )}
            {fieldId === null && (
              <p className="text-[12.5px] text-ink-subtle">
                Choose a field to see the work.
              </p>
            )}
            {plan && (
              <ol
                className={`flex flex-col overflow-hidden rounded-md border border-line ${loading ? "opacity-60" : ""}`}
              >
                {plan.stages.map((stage, index) => {
                  const info = STAGES[stage.event_type];
                  return (
                    <li
                      key={`${stage.event_type}-${index}`}
                      className="grid grid-cols-[24px_88px_minmax(0,1fr)] gap-x-2.5 gap-y-0.5 border-b border-line-soft px-2.5 py-2 last:border-b-0"
                    >
                      <span className="row-span-2 flex size-6 items-center justify-center rounded-full border-[1.5px] border-dashed border-warning text-[10px] font-bold text-warning-ink">
                        {info?.key}
                      </span>
                      <span className="text-[12.5px] font-semibold">
                        {info?.name ?? stage.event_type}
                      </span>
                      <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-[12.5px]">
                        <span className="rounded-full bg-neutral-soft px-2 py-px text-[11.5px] text-neutral-ink">
                          {stage.operator ?? "No operator"}
                        </span>
                        <span className="truncate text-ink-muted">
                          {stage.machine ?? "No machine"}
                        </span>
                      </span>
                      <span className="text-[11.5px] text-ink-subtle tabular-nums">
                        {weekdayDay(stage.day)}
                      </span>
                      <span className="text-[11.5px] text-ink-subtle">
                        {stageRule(stage.event_type, product, farm)}
                        {stage.clash && (
                          <span className="ml-1.5 text-danger-ink">
                            · {stage.clash}
                          </span>
                        )}
                        {stage.warning && (
                          <span className="ml-1.5 text-warning-ink">
                            · {stage.warning}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {plan && (
            <dl className="grid grid-cols-2 gap-3 text-[12.5px] sm:grid-cols-4">
              <Fact
                label="Area"
                value={`${trimNumber(Number(plan.area_hectares), 2)} ha`}
              />
              <Fact
                label="Expected"
                value={
                  plan.expected_tonnes === null
                    ? "—"
                    : `${trimNumber(plan.expected_tonnes)} t`
                }
              />
              <Fact
                label="Bales"
                value={
                  plan.expected_bales === null
                    ? "—"
                    : `≈ ${plan.expected_bales}`
                }
              />
              <div className="flex min-w-0 flex-col gap-1">
                <label htmlFor={storeId} className="text-ink-subtle">
                  Store in
                </label>
                <select
                  id={storeId}
                  value={store}
                  onChange={(event) => setStoreChoice(event.target.value)}
                  className={INPUT}
                >
                  <option value="">Decide later</option>
                  {stores.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.name}
                    </option>
                  ))}
                </select>
              </div>
            </dl>
          )}
          <ErrorLine message={message} />
        </div>
      </div>
    </HayDialog>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-ink-subtle">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * When the field's next cut can start, from its latest cut on the page: the day after that
 * cut's last work, and a month after it as the suggestion. The API checks the same.
 */
function nextAfter(cuts: HayCut[], fieldId: number | null) {
  const latest = lastCut(cuts, fieldId);
  if (!latest) return null;
  const last = [latest.starts_on, ...latest.stages.map(endDay)].sort().at(-1)!;
  return { earliest: addDays(last, 1), suggested: addMonths(last, 1) };
}

function lastCut(cuts: HayCut[], fieldId: number | null) {
  return cuts
    .filter((cut) => cut.field_id === fieldId)
    .sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0];
}
