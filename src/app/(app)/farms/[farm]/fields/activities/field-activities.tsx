"use client";

import { useEffect, useState, useTransition } from "react";

import {
  fieldEvents,
  fieldYields,
  saveEvent,
  yieldContext,
  type YieldContext,
} from "@/actions/events";
import type { FieldEvent, YieldRecord } from "@/lib/api";

import { ActivityForm } from "./activity-form";
import {
  ACTIVITY_TYPES,
  activityColor,
  activityDetail,
  activityLabel,
  endDay,
  formatDay,
  formatSpan,
  formatYield,
  startDay,
  todayIso,
} from "./activity-types";

type Editing = number | "new" | null;

/** Per unit, so bales and tonnes from one field never add up into one number. */
function yieldTotals(records: YieldRecord[]) {
  const totals = new Map<YieldRecord["unit"], number>();
  for (const record of records)
    totals.set(
      record.unit,
      (totals.get(record.unit) ?? 0) + Number(record.quantity),
    );
  return [...totals].map(([unit, quantity]) =>
    formatYield({ unit, quantity: String(Number(quantity.toFixed(3))) }),
  );
}

export function FieldActivities({
  farmId,
  fieldId,
  fieldHectares,
  season,
  openEventId,
  onCountChange,
  onChanged,
}: {
  farmId: number;
  fieldId: number;
  fieldHectares?: number;
  /** The season picked in the header, which the summary counts. */
  season: { id: number; name: string } | null;
  /** An activity to open straight away (picked on the timeline), or "new" to start one. */
  openEventId?: number | "new" | null;
  onCountChange?: (count: number) => void;
  /** After an activity is saved or deleted here. */
  onChanged?: () => void;
}) {
  const [events, setEvents] = useState<FieldEvent[] | null>(null);
  const [yields, setYields] = useState<YieldRecord[]>([]);
  const [context, setContext] = useState<YieldContext | null>(null);
  const [completing, setCompleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<Editing>(openEventId ?? null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    let current = true;
    Promise.all([fieldEvents(farmId, fieldId), fieldYields(farmId, fieldId)])
      .then(([loadedEvents, loadedYields]) => {
        if (!current) return;
        setYields(loadedYields);
        setEvents(loadedEvents);
      })
      .catch(() => current && setFailed(true));
    // Only the yield form needs it, so a failure there must not hide the activities.
    yieldContext(farmId, fieldId)
      .then((loaded) => current && setContext(loaded))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [farmId, fieldId]);

  useEffect(() => {
    if (events) onCountChange?.(events.length);
  }, [events, onCountChange]);

  const replace = (event: FieldEvent) => {
    setEvents((current) => [
      ...(current ?? []).filter((existing) => existing.id !== event.id),
      event,
    ]);
    onChanged?.();
  };
  const recordOf = (eventId: number) =>
    yields.find((record) => record.field_event_id === eventId) ?? null;
  const open = (id: Editing, complete = false) => {
    setCompleting(complete);
    setEditing(id);
  };

  if (failed)
    return (
      <p className="p-4 text-[12.5px] text-danger-ink">
        The activities couldn&apos;t be loaded. Close the field and open it
        again.
      </p>
    );
  if (!events)
    return (
      <p className="p-4 text-[12.5px] text-ink-subtle">Loading activities…</p>
    );

  if (editing !== null) {
    return (
      <ActivityForm
        key={editing}
        farmId={farmId}
        fieldId={fieldId}
        fieldHectares={fieldHectares}
        event={
          typeof editing === "number"
            ? (events.find((event) => event.id === editing) ?? null)
            : null
        }
        record={typeof editing === "number" ? recordOf(editing) : null}
        context={context}
        completing={completing}
        onStored={replace}
        onCropPlanned={(row) =>
          setContext((current) =>
            current
              ? { ...current, fieldSeasons: [...current.fieldSeasons, row] }
              : current,
          )
        }
        onSaved={(event, record) => {
          setYields((current) => [
            ...current.filter(
              (existing) => existing.field_event_id !== event.id,
            ),
            ...(record ? [record] : []),
          ]);
          replace(event);
          setEditing(null);
        }}
        onDeleted={(id) => {
          setYields((current) =>
            current.filter((record) => record.field_event_id !== id),
          );
          setEvents((current) =>
            (current ?? []).filter((event) => event.id !== id),
          );
          onChanged?.();
          setEditing(null);
        }}
        onCancel={() => setEditing(null)}
      />
    );
  }

  const today = todayIso();
  const planned = events
    .filter((event) => event.status === "planned")
    .sort((a, b) => startDay(a).localeCompare(startDay(b)));
  const done = events
    .filter((event) => event.status === "done")
    .sort((a, b) => startDay(b).localeCompare(startDay(a)));
  const inSeason = (event: FieldEvent) =>
    !season || event.season_id === season.id;
  const next = planned.find((event) => endDay(event) >= today);
  const seasonYield = yieldTotals(
    yields.filter((record) => !season || record.season_id === season.id),
  );

  const markDone = (event: FieldEvent) =>
    startTransition(async () => {
      const result = await saveEvent(farmId, fieldId, event.id, {
        event_type: event.event_type,
        status: "done",
        starts_on: startDay(event),
        ends_on: endDay(event),
        title: event.title,
        product: event.product,
        quantity: event.quantity,
        unit: event.unit,
        cut_number: event.cut_number,
        operator: event.operator,
        machine: event.machine,
        notes: event.notes,
      });
      if (result.ok) replace(result.event);
    });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <section className="flex flex-col gap-2">
          <h3 className="text-[12px] font-semibold text-ink-muted">
            {season ? `Season ${season.name}` : "All seasons"}
          </h3>
          <dl className="grid grid-cols-3 gap-1.5">
            <Tile label="Done" value={String(done.filter(inSeason).length)} />
            <Tile
              label="Planned"
              value={String(planned.filter(inSeason).length)}
              tone="warning"
            />
            <Tile label="Next" value={next ? formatDay(startDay(next)) : "—"} />
          </dl>
          {seasonYield.length > 0 && (
            <p className="flex flex-wrap items-baseline gap-x-2 rounded-md border border-line px-2.5 py-1.5 text-[12.5px]">
              <span className="text-[11px] text-ink-subtle">Yield</span>
              <span className="font-semibold tabular-nums">
                {seasonYield.join(" · ")}
              </span>
            </p>
          )}
        </section>

        <button
          type="button"
          onClick={() => open("new")}
          className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-accent text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover"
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
          New activity
        </button>

        {events.length === 0 && (
          <div className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-line-strong px-4 py-8 text-center">
            <p className="font-semibold">No activities yet</p>
            <p className="max-w-[300px] text-[12.5px] text-ink-subtle">
              Log work done on this field, like sowing or spraying, or plan
              what&apos;s coming so it shows on the timeline.
            </p>
          </div>
        )}

        {planned.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="text-[12px] font-semibold text-ink-muted">
              Upcoming · {planned.length}
            </h3>
            {planned.map((event) => {
              const overdue = endDay(event) < today;
              return (
                <div
                  key={event.id}
                  className="flex gap-3 rounded-lg border border-dashed border-warning bg-warning-soft p-2.5 text-warning-ink"
                >
                  <button
                    type="button"
                    onClick={() => open(event.id)}
                    className="flex min-w-0 flex-1 cursor-pointer gap-3 text-left"
                  >
                    <span className="flex w-10 flex-none flex-col items-center leading-tight">
                      <span className="text-[11px]">
                        {formatDay(startDay(event)).slice(3)}
                      </span>
                      <span className="text-lg font-semibold text-ink tabular-nums">
                        {Number(startDay(event).slice(8))}
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex items-center gap-1.5 font-semibold text-ink">
                        <span
                          className="size-2 flex-none rounded-[2px]"
                          style={{
                            background: activityColor(event.event_type),
                          }}
                        />
                        <span className="truncate">{activityLabel(event)}</span>
                      </span>
                      <span className="truncate text-xs text-ink-muted">
                        {[formatSpan(event), activityDetail(event)]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      <span className="text-xs font-medium">
                        {overdue ? "Overdue · not marked done" : "Planned"}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      // Baling and harvest are finished by saying what they yielded.
                      ACTIVITY_TYPES[event.event_type].yields
                        ? open(event.id, true)
                        : markDone(event)
                    }
                    className="h-7 flex-none cursor-pointer self-center rounded-md border border-line-strong bg-raised px-2 text-xs font-medium text-ink hover:bg-hover"
                  >
                    {ACTIVITY_TYPES[event.event_type].yields
                      ? "Record yield"
                      : "Mark done"}
                  </button>
                </div>
              );
            })}
          </section>
        )}

        {done.length > 0 && (
          <section className="flex flex-col">
            <h3 className="mb-1 text-[12px] font-semibold text-ink-muted">
              History · {done.length}
            </h3>
            {done.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => open(event.id)}
                className="-mx-1.5 flex cursor-pointer items-start gap-2.5 rounded-md px-1.5 py-2 text-left hover:bg-hover"
              >
                <span
                  className="mt-1.5 size-2 flex-none rounded-full"
                  style={{ background: activityColor(event.event_type) }}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex gap-2">
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {activityLabel(event)}
                    </span>
                    {recordOf(event.id) && (
                      <span className="flex-none rounded bg-accent-soft px-1.5 text-xs font-medium text-accent-soft-ink tabular-nums">
                        {formatYield(recordOf(event.id)!)}
                      </span>
                    )}
                    <span className="flex-none text-xs text-ink-subtle tabular-nums">
                      {formatSpan(event)}
                    </span>
                  </span>
                  {activityDetail(event) && (
                    <span className="truncate text-xs text-ink-subtle">
                      {activityDetail(event)}
                    </span>
                  )}
                  {event.machine && (
                    <span className="truncate text-xs text-ink-muted">
                      {event.machine}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

function Tile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "warning";
}) {
  return (
    <div className="rounded-md border border-line px-2.5 py-1.5">
      <dt className="text-[11px] text-ink-subtle">{label}</dt>
      <dd
        className={`text-[15px] font-semibold tabular-nums ${tone === "warning" ? "text-warning-ink" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}
