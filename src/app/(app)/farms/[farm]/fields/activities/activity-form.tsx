"use client";

import { useId, useState, useTransition, type ReactNode } from "react";

import {
  deleteEvent,
  planCrop,
  saveEvent,
  saveEventYield,
  type EventInput,
  type YieldContext,
} from "@/actions/events";
import {
  EVENT_TYPES,
  YIELD_UNITS,
  type Crop,
  type EventType,
  type FieldErrors,
  type FieldEvent,
  type FieldSeasonRow,
  type Season,
  type YieldRecord,
  type YieldUnit,
} from "@/lib/api";

import {
  ACTIVITY_GROUPS,
  ACTIVITY_TYPES,
  endDay,
  startDay,
  todayIso,
  trimDecimal,
  YIELD_UNIT_LABELS,
} from "./activity-types";

type Draft = Omit<EventInput, "cut_number"> & { cut_number: string };

/** `unit: null` follows the default for the operation and crop until one is picked. */
type YieldDraft = {
  quantity: string;
  unit: YieldUnit | null;
  moisture: string;
};

const INPUT =
  "h-8 w-full min-w-0 rounded-md border border-line bg-raised px-2.5 text-[13px] text-ink focus:border-focus focus:ring-3 focus:ring-focus/20 focus:outline-none disabled:opacity-60";

export function ActivityForm({
  farmId,
  fieldId,
  fieldHectares,
  event,
  record,
  context,
  completing = false,
  onStored,
  onCropPlanned,
  onSaved,
  onDeleted,
  onCancel,
}: {
  farmId: number;
  fieldId: number;
  /** For the per-hectare hint next to a yield. */
  fieldHectares?: number;
  event: FieldEvent | null;
  /** The yield already recorded for this activity. */
  record: YieldRecord | null;
  context: YieldContext | null;
  /** Opened from "Record yield" on a planned activity: start it as done. */
  completing?: boolean;
  /** The activity is saved but the form stays open, e.g. while its yield is corrected. */
  onStored: (event: FieldEvent) => void;
  onCropPlanned: (row: FieldSeasonRow) => void;
  onSaved: (event: FieldEvent, record: YieldRecord | null) => void;
  onDeleted: (id: number) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => ({
    ...toDraft(event),
    ...(completing ? { status: "done" as const } : {}),
  }));
  const [yieldDraft, setYieldDraft] = useState<YieldDraft>(() => ({
    quantity: record ? trimDecimal(record.quantity) : "",
    unit: record?.unit ?? null,
    moisture: record?.moisture_percent
      ? trimDecimal(record.moisture_percent)
      : "",
  }));
  const [cropChoice, setCropChoice] = useState("");
  // Once the activity is created, saving again updates it instead of creating another.
  const [stored, setStored] = useState<FieldEvent | null>(event);
  const [currentRecord, setCurrentRecord] = useState(record);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const type = ACTIVITY_TYPES[draft.event_type];

  const season =
    context && draft.starts_on
      ? seasonOn(context.seasons, draft.starts_on)
      : null;
  const fieldSeason =
    context && season ? cropRow(context.fieldSeasons, season.id) : null;
  const crop = fieldSeason?.crop_id
    ? (context?.crops.find((c) => c.id === fieldSeason.crop_id) ?? null)
    : null;
  const defaultUnit: YieldUnit =
    type.yields === "bale" ? "bale" : (crop?.default_yield_unit ?? "t");
  const unit = yieldDraft.unit ?? defaultUnit;
  const recordsYield = Boolean(type.yields) && draft.status === "done";
  const quantity = yieldDraft.quantity.trim().replace(",", ".");

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const changeType = (next: EventType) => {
    setDraft((current) => ({
      ...current,
      event_type: next,
      // Follow the new type's unit unless one was typed for this operation.
      unit:
        !current.unit ||
        current.unit === ACTIVITY_TYPES[current.event_type].unit
          ? (ACTIVITY_TYPES[next].unit ?? "")
          : current.unit,
    }));
    // Bales and tonnes are different measures: a new kind of work starts from its own default.
    if (ACTIVITY_TYPES[next].yields !== type.yields)
      setYieldDraft((current) => ({ ...current, unit: null }));
  };

  const changeStart = (starts_on: string) =>
    setDraft((current) => ({
      ...current,
      starts_on,
      ends_on:
        current.ends_on && current.ends_on < starts_on
          ? starts_on
          : current.ends_on,
      // A new operation dated after today is a plan.
      status: event
        ? current.status
        : starts_on > todayIso()
          ? "planned"
          : "done",
    }));

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      setErrors({});
      const wantsYield = recordsYield && quantity !== "";
      let record = currentRecord;

      if (wantsYield && !fieldSeason) {
        if (!season) {
          setErrors({
            yield_quantity: [
              "No season covers this date. Add one in Settings → Seasons first.",
            ],
          });
          return;
        }
        if (!cropChoice) {
          setErrors({
            crop: [
              `Pick the crop grown here in ${season.name}; the yield counts against it.`,
            ],
          });
          return;
        }
        const planned = await planCrop(
          farmId,
          fieldId,
          season.id,
          Number(cropChoice),
        );
        if (!planned.ok) {
          setMessage(planned.message);
          return;
        }
        onCropPlanned(planned.fieldSeason);
      }

      // A plan has no yield yet, and other kinds of work have none: drop it before the API refuses.
      if (record && stored && !recordsYield) {
        const removed = await saveEventYield(farmId, fieldId, stored.id, null);
        if (!removed.ok) {
          setMessage(
            removed.message ?? "The yield couldn't be removed. Try again.",
          );
          return;
        }
        record = null;
        setCurrentRecord(null);
      }

      const text = (value: string | null) => value?.trim() || null;
      const result = await saveEvent(farmId, fieldId, stored?.id ?? null, {
        ...draft,
        ends_on: draft.ends_on || null,
        title: text(draft.title),
        product: text(draft.product),
        quantity: text(draft.quantity)?.replace(",", ".") ?? null,
        unit: text(draft.quantity) ? text(draft.unit) : null,
        cut_number:
          type.cuts && draft.cut_number ? Number(draft.cut_number) : null,
        operator: text(draft.operator),
        machine: text(draft.machine),
        notes: text(draft.notes),
      });
      if (!result.ok) {
        setErrors(result.errors ?? {});
        setMessage(
          result.errors
            ? null
            : (result.message ?? "The activity couldn't be saved. Try again."),
        );
        return;
      }
      setStored(result.event);

      if (recordsYield && (wantsYield || record)) {
        const saved = await saveEventYield(
          farmId,
          fieldId,
          result.event.id,
          wantsYield
            ? {
                quantity,
                unit,
                moisture_percent:
                  yieldDraft.moisture.trim().replace(",", ".") || null,
              }
            : null,
        );
        if (!saved.ok) {
          onStored(result.event);
          const yieldErrors = Object.fromEntries(
            Object.entries(saved.errors ?? {}).map(([key, value]) => [
              `yield_${key}`,
              value,
            ]),
          );
          setErrors(yieldErrors);
          setMessage(
            saved.errors
              ? "The activity is saved, but its yield isn't. Check the yield and save again."
              : (saved.message ?? "The yield couldn't be saved. Try again."),
          );
          return;
        }
        record = saved.record;
      }
      onSaved(result.event, record);
    });

  const remove = () =>
    stored &&
    startTransition(async () => {
      const result = await deleteEvent(farmId, fieldId, stored.id);
      if (result && !result.ok)
        setMessage(
          result.message ?? "The activity couldn't be deleted. Try again.",
        );
      else onDeleted(stored.id);
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Back to activities"
            className="flex size-7 cursor-pointer items-center justify-center rounded-md text-ink-subtle hover:bg-neutral-soft hover:text-ink"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <h3 className="text-[14px] font-semibold">
            {stored ? "Edit activity" : "New activity"}
          </h3>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
          <Field label="Operation">
            {(id) => (
              <select
                id={id}
                value={draft.event_type}
                onChange={(e) => changeType(e.target.value as EventType)}
                className={INPUT}
              >
                {Object.entries(ACTIVITY_GROUPS).map(([group, { label }]) => (
                  <optgroup key={group} label={label}>
                    {EVENT_TYPES.filter(
                      (value) => ACTIVITY_TYPES[value].group === group,
                    ).map((value) => (
                      <option key={value} value={value}>
                        {ACTIVITY_TYPES[value].label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
          </Field>
          <div className="flex flex-col gap-1.5">
            <span
              className="text-[12.5px] font-medium text-ink-muted"
              id="activity-status"
            >
              Status
            </span>
            <div
              role="radiogroup"
              aria-labelledby="activity-status"
              className="flex h-8 gap-0.5 rounded-md bg-track p-0.5 text-xs"
            >
              {(["done", "planned"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  role="radio"
                  aria-checked={draft.status === status}
                  onClick={() => set("status", status)}
                  className={`cursor-pointer rounded px-2.5 ${draft.status === status ? "bg-raised font-medium shadow-[0_1px_2px_rgba(26,32,38,0.12)]" : "text-ink-muted hover:text-ink"}`}
                >
                  {status === "done" ? "Done" : "Planned"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Field label="Title" hint="optional">
          {(id) => (
            <input
              id={id}
              value={draft.title ?? ""}
              onChange={(e) => set("title", e.target.value)}
              placeholder={type.label}
              maxLength={255}
              className={INPUT}
            />
          )}
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts" error={errors.occurred_at?.[0]}>
            {(id) => (
              <input
                id={id}
                type="date"
                required
                value={draft.starts_on}
                onChange={(e) => changeStart(e.target.value)}
                className={INPUT}
              />
            )}
          </Field>
          <Field
            label="Ends"
            hint="if longer than a day"
            error={errors.ends_at?.[0]}
          >
            {(id) => (
              <input
                id={id}
                type="date"
                value={draft.ends_on ?? ""}
                min={draft.starts_on || undefined}
                onChange={(e) => set("ends_on", e.target.value)}
                className={INPUT}
              />
            )}
          </Field>
        </div>

        {type.yields ? (
          <YieldSection
            kind={type.yields}
            recordsYield={recordsYield}
            draft={yieldDraft}
            unit={unit}
            onChange={(patch) =>
              setYieldDraft((current) => ({ ...current, ...patch }))
            }
            season={season}
            crop={crop}
            hasCrop={Boolean(fieldSeason)}
            crops={context?.crops ?? []}
            cropChoice={cropChoice}
            onCropChoice={setCropChoice}
            fieldHectares={fieldHectares}
            errors={errors}
            loading={!context}
          />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)_96px_80px] gap-3">
            <Field
              label="Product"
              hint="seed, fertiliser, spray…"
              error={errors.product?.[0]}
            >
              {(id) => (
                <input
                  id={id}
                  value={draft.product ?? ""}
                  onChange={(e) => set("product", e.target.value)}
                  maxLength={255}
                  className={INPUT}
                />
              )}
            </Field>
            <Field label="Rate" error={errors.quantity?.[0]}>
              {(id) => (
                <input
                  id={id}
                  inputMode="decimal"
                  value={draft.quantity ?? ""}
                  onChange={(e) => set("quantity", e.target.value)}
                  className={`${INPUT} tabular-nums`}
                />
              )}
            </Field>
            <Field label="Unit" error={errors.unit?.[0]}>
              {(id) => (
                <input
                  id={id}
                  value={draft.unit ?? ""}
                  onChange={(e) => set("unit", e.target.value)}
                  maxLength={32}
                  className={INPUT}
                />
              )}
            </Field>
          </div>
        )}

        {type.cuts && (
          <Field
            label="Cut"
            hint="first, second… cut of the season"
            error={errors.cut_number?.[0]}
          >
            {(id) => (
              <input
                id={id}
                type="number"
                min={1}
                value={draft.cut_number}
                onChange={(e) => set("cut_number", e.target.value)}
                className={`${INPUT} w-24`}
              />
            )}
          </Field>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Operator" error={errors.operator?.[0]}>
            {(id) => (
              <input
                id={id}
                value={draft.operator ?? ""}
                onChange={(e) => set("operator", e.target.value)}
                placeholder="Who does it"
                maxLength={255}
                className={INPUT}
              />
            )}
          </Field>
          <Field label="Machine" error={errors.machine?.[0]}>
            {(id) => (
              <>
                <input
                  id={id}
                  value={draft.machine ?? ""}
                  onChange={(e) => set("machine", e.target.value)}
                  placeholder="Pick or type a machine"
                  maxLength={255}
                  list={`${id}-machines`}
                  className={INPUT}
                />
                <datalist id={`${id}-machines`}>
                  {context?.machines.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
        </div>

        <Field label="Notes">
          {(id) => (
            <textarea
              id={id}
              value={draft.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
              className="w-full rounded-md border border-line bg-raised px-2.5 py-2 text-[13px] focus:border-focus focus:ring-3 focus:ring-focus/20 focus:outline-none"
            />
          )}
        </Field>

        {message && (
          <p
            role="alert"
            className="rounded-md border border-danger-line bg-danger-bg px-3 py-2 text-[12.5px] text-danger-ink"
          >
            {message}
          </p>
        )}
      </div>

      <div className="flex flex-none items-center gap-2 border-t border-line px-4 py-3">
        {stored &&
          (confirming ? (
            <>
              <span className="text-[12.5px] text-danger-ink">
                {currentRecord
                  ? "Delete this activity and its yield?"
                  : "Delete this activity?"}
              </span>
              <button
                type="button"
                onClick={remove}
                disabled={pending}
                className="h-8 cursor-pointer rounded-md bg-danger px-3 text-[12.5px] font-semibold text-white disabled:opacity-60"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="h-8 cursor-pointer rounded-md px-2 text-[12.5px] text-ink-muted hover:bg-neutral-soft"
              >
                Keep
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="h-8 cursor-pointer rounded-md px-2 text-[12.5px] font-medium text-danger-ink hover:bg-danger-bg"
            >
              Delete
            </button>
          ))}
        <span className="flex-1" />
        <button
          type="button"
          onClick={onCancel}
          className="h-8 cursor-pointer rounded-md border border-line-strong bg-raised px-3 text-[12.5px] font-medium hover:bg-hover"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="h-8 cursor-pointer rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-60"
        >
          {pending
            ? "Saving…"
            : stored
              ? "Save activity"
              : draft.status === "planned"
                ? "Plan activity"
                : "Log activity"}
        </button>
      </div>
    </form>
  );
}

function YieldSection({
  kind,
  recordsYield,
  draft,
  unit,
  onChange,
  season,
  crop,
  hasCrop,
  crops,
  cropChoice,
  onCropChoice,
  fieldHectares,
  errors,
  loading,
}: {
  kind: "bale" | "crop";
  recordsYield: boolean;
  draft: YieldDraft;
  unit: YieldUnit;
  onChange: (patch: Partial<YieldDraft>) => void;
  season: Season | null;
  crop: Crop | null;
  hasCrop: boolean;
  crops: Crop[];
  cropChoice: string;
  onCropChoice: (id: string) => void;
  fieldHectares?: number;
  errors: FieldErrors;
  loading: boolean;
}) {
  const perHectare =
    fieldHectares && Number(draft.quantity.replace(",", ".")) > 0
      ? Number(draft.quantity.replace(",", ".")) / fieldHectares
      : null;

  return (
    <section
      aria-label="Yield"
      className="flex flex-col gap-2.5 rounded-lg border border-line bg-canvas p-3"
    >
      <div className="flex items-baseline gap-2">
        <h4 className="text-[12.5px] font-semibold">
          {kind === "bale" ? "Bales made" : "Harvested yield"}
        </h4>
        <span className="min-w-0 flex-1 truncate text-right text-xs text-ink-subtle">
          {loading
            ? "Loading…"
            : !season
              ? "No season covers this date"
              : crop
                ? `Counts towards ${crop.name} · ${season.name}`
                : hasCrop
                  ? `Counts towards ${season.name}`
                  : `No crop planned in ${season.name}`}
        </span>
      </div>

      {!recordsYield ? (
        <p className="text-[12.5px] text-ink-subtle">
          Record the yield once the work is done.
        </p>
      ) : (
        <>
          <div
            className={`grid gap-3 ${unit === "t" || unit === "kg" ? "grid-cols-[minmax(0,1fr)_88px_88px]" : "grid-cols-[minmax(0,1fr)_88px]"}`}
          >
            <Field
              label={kind === "bale" ? "Bales" : "Quantity"}
              hint={
                perHectare
                  ? `≈ ${perHectare.toFixed(perHectare < 10 ? 2 : 1)} ${YIELD_UNIT_LABELS[unit]}/ha`
                  : "optional"
              }
              error={errors.yield_quantity?.[0]}
            >
              {(id) => (
                <input
                  id={id}
                  inputMode="decimal"
                  value={draft.quantity}
                  onChange={(e) => onChange({ quantity: e.target.value })}
                  placeholder={kind === "bale" ? "e.g. 120" : "e.g. 5.8"}
                  disabled={!season}
                  className={`${INPUT} tabular-nums`}
                />
              )}
            </Field>
            <Field label="Unit" error={errors.yield_unit?.[0]}>
              {(id) => (
                <select
                  id={id}
                  value={unit}
                  onChange={(e) =>
                    onChange({ unit: e.target.value as YieldUnit })
                  }
                  disabled={!season}
                  className={INPUT}
                >
                  {YIELD_UNITS.map((value) => (
                    <option key={value} value={value}>
                      {YIELD_UNIT_LABELS[value]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            {(unit === "t" || unit === "kg") && (
              <Field
                label="Moisture"
                hint="%"
                error={errors.yield_moisture_percent?.[0]}
              >
                {(id) => (
                  <input
                    id={id}
                    inputMode="decimal"
                    value={draft.moisture}
                    onChange={(e) => onChange({ moisture: e.target.value })}
                    disabled={!season}
                    className={`${INPUT} tabular-nums`}
                  />
                )}
              </Field>
            )}
          </div>

          {season && !hasCrop && !loading && (
            <Field
              label={`Crop in ${season.name}`}
              hint="the yield counts against it"
              error={errors.crop?.[0]}
            >
              {(id) => (
                <select
                  id={id}
                  value={cropChoice}
                  onChange={(e) => onCropChoice(e.target.value)}
                  className={INPUT}
                >
                  <option value="">Pick the crop grown here…</option>
                  {crops
                    .filter((option) => !option.archived)
                    .map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                </select>
              )}
            </Field>
          )}
          {!season && !loading && (
            <p className="text-xs text-warning-ink">
              Add a season that covers this date in Settings → Seasons to record
              its yield.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[12.5px] font-medium text-ink-muted">
        {label}
        {hint && <span className="font-normal text-ink-subtle"> · {hint}</span>}
      </label>
      {children(id)}
      {error && <span className="text-xs text-danger-ink">{error}</span>}
    </div>
  );
}

/** The season the API files a day under: the active one when seasons overlap, else the latest. */
function seasonOn(seasons: Season[], day: string) {
  const covering = seasons.filter(
    (season) => season.starts_on <= day && season.ends_on >= day,
  );
  return (
    covering.find((season) => season.status === "active") ??
    covering.sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] ??
    null
  );
}

function cropRow(rows: FieldSeasonRow[], seasonId: number) {
  return (
    rows
      .filter((row) => row.season_id === seasonId)
      .sort((a, b) => a.sequence - b.sequence)[0] ?? null
  );
}

function toDraft(event: FieldEvent | null): Draft {
  if (!event) {
    return {
      event_type: "soil_preparation",
      status: "done",
      starts_on: todayIso(),
      ends_on: null,
      title: "",
      product: "",
      quantity: "",
      unit: "",
      cut_number: "",
      operator: "",
      machine: "",
      notes: "",
    };
  }
  const ends = endDay(event);
  return {
    event_type: event.event_type,
    status: event.status,
    starts_on: startDay(event),
    ends_on: ends === startDay(event) ? null : ends,
    title: event.title ?? "",
    product: event.product ?? "",
    quantity: event.quantity ? trimDecimal(event.quantity) : "",
    unit: event.unit ?? "",
    cut_number: event.cut_number ? String(event.cut_number) : "",
    operator: event.operator ?? "",
    machine: event.machine ?? "",
    notes: event.notes ?? "",
  };
}
