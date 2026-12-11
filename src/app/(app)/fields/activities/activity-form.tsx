"use client";

import { useId, useState, useTransition, type ReactNode } from "react";

import { deleteEvent, saveEvent, type EventInput } from "@/actions/events";
import {
  EVENT_TYPES,
  type EventType,
  type FieldErrors,
  type FieldEvent,
} from "@/lib/api";

import {
  ACTIVITY_GROUPS,
  ACTIVITY_TYPES,
  endDay,
  startDay,
  todayIso,
  trimDecimal,
} from "./activity-types";

type Draft = Omit<EventInput, "cut_number"> & { cut_number: string };

const INPUT =
  "h-8 w-full min-w-0 rounded-md border border-line bg-raised px-2.5 text-[13px] text-ink focus:border-focus focus:ring-3 focus:ring-focus/20 focus:outline-none";

export function ActivityForm({
  farmId,
  fieldId,
  event,
  onSaved,
  onDeleted,
  onCancel,
}: {
  farmId: number;
  fieldId: number;
  event: FieldEvent | null;
  onSaved: (event: FieldEvent) => void;
  onDeleted: (id: number) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(event));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const type = ACTIVITY_TYPES[draft.event_type];

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const changeType = (next: EventType) =>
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
      const text = (value: string | null) => value?.trim() || null;
      const result = await saveEvent(farmId, fieldId, event?.id ?? null, {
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
      if (result.ok) onSaved(result.event);
      else {
        setErrors(result.errors ?? {});
        setMessage(
          result.errors
            ? null
            : (result.message ?? "The activity couldn't be saved. Try again."),
        );
      }
    });

  const remove = () =>
    event &&
    startTransition(async () => {
      const result = await deleteEvent(farmId, fieldId, event.id);
      if (result && !result.ok)
        setMessage(
          result.message ?? "The activity couldn't be deleted. Try again.",
        );
      else onDeleted(event.id);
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
            {event ? "Edit activity" : "New activity"}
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
              <input
                id={id}
                value={draft.machine ?? ""}
                onChange={(e) => set("machine", e.target.value)}
                placeholder="Tractor + implement"
                maxLength={255}
                className={INPUT}
              />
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
        {event &&
          (confirming ? (
            <>
              <span className="text-[12.5px] text-danger-ink">
                Delete this activity?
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
            : event
              ? "Save activity"
              : draft.status === "planned"
                ? "Plan activity"
                : "Log activity"}
        </button>
      </div>
    </form>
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
