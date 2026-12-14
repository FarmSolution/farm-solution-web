"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { type MapLayer, MapView } from "@/features/gis";
import type { DayVisit, Field, FieldEvent } from "@/lib/api";

import { activityLabel } from "../fields/activities/activity-types";
import { initials } from "../users/user-labels";
import {
  clock,
  dayTitle,
  duration,
  fieldMinutes,
  hours,
  kilometers,
  minuteOfDay,
  minutesBetween,
  openCount,
  type OperatorEntry,
  operatorStatus,
  routeLines,
  shiftAt,
  shiftColor,
  shiftDay,
  STATUS,
  visitPosition,
  visitStatus,
  workVisits,
} from "./day-view";

type Named = { id: number; name: string };
type Farm = { id: number; timezone: string };

export function OperatorDays({
  farm,
  day,
  isToday,
  operators,
  fields,
  machines,
  events,
}: {
  farm: Farm;
  day: string;
  isToday: boolean;
  operators: OperatorEntry[];
  fields: Field[];
  machines: Named[];
  events: FieldEvent[];
}) {
  const [operatorId, setOperatorId] = useState(
    () =>
      (operators.find((entry) => entry.day && openCount(entry.day.visits) > 0) ??
        operators.find((entry) => entry.day) ??
        operators[0])?.user.id ?? null,
  );
  const operator = operators.find((entry) => entry.user.id === operatorId);
  const machineName = useMemo(
    () => new Map(machines.map((machine) => [machine.id, machine.name])),
    [machines],
  );

  const days = operators.flatMap((entry) => (entry.day ? [entry.day] : []));
  const allVisits = days.flatMap((tracked) => tracked.visits);

  return (
    <div className="flex min-w-0 flex-1">
      <aside
        aria-label="Operators"
        className="flex w-[290px] flex-none flex-col border-r border-line bg-raised"
      >
        <div className="flex flex-col gap-2.5 border-b border-line px-3 pt-3 pb-2.5">
          <div className="flex items-center gap-1.5">
            <DayLink farmId={farm.id} day={shiftDay(day, -1)} label="Previous day" path="m15 18-6-6 6-6" />
            <h1 className="flex-1 text-center text-sm font-semibold">
              {dayTitle(day)}
            </h1>
            <DayLink
              farmId={farm.id}
              day={isToday ? null : shiftDay(day, 1)}
              label="Next day"
              path="m9 18 6-6-6-6"
            />
          </div>
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line tabular-nums">
            <Stat label="On fields" value={hours(fieldMinutes(allVisits))} />
            <Stat label="Visits" value={String(workVisits(allVisits).length)} />
            <Stat
              label="Not logged"
              value={String(openCount(allVisits))}
              className="text-warning-ink"
            />
          </dl>
        </div>
        <ul className="flex-1 overflow-auto p-1.5">
          {operators.length === 0 && (
            <li className="p-3 text-[12.5px] text-ink-subtle">
              Nobody on this farm uses the app yet. Give members app access on
              the Users page.
            </li>
          )}
          {operators.map((entry) => (
            <li key={entry.user.id}>
              <OperatorRow
                entry={entry}
                day={day}
                farm={farm}
                machineName={machineName}
                selected={entry.user.id === operatorId}
                onSelect={() => setOperatorId(entry.user.id)}
              />
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-3 py-2.5 text-[11.5px] leading-4 text-ink-subtle">
          Summaries arrive when each phone syncs. Tracking runs only during
          shifts.
        </p>
      </aside>

      {operator ? (
        <OperatorDay
          key={operator.user.id}
          entry={operator}
          farm={farm}
          day={day}
          fields={fields}
          machineName={machineName}
          events={events}
        />
      ) : (
        <main className="flex flex-1 items-center justify-center text-ink-subtle">
          No operators to show.
        </main>
      )}
    </div>
  );
}

function DayLink({
  farmId,
  day,
  label,
  path,
}: {
  farmId: number;
  day: string | null;
  label: string;
  path: string;
}) {
  const icon = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
  const box = "flex size-[30px] items-center justify-center rounded-md";
  if (!day)
    return (
      <span aria-disabled="true" aria-label={label} className={`${box} text-disabled-ink`}>
        {icon}
      </span>
    );
  return (
    <Link
      href={`/farms/${farmId}/operator-days?day=${day}`}
      aria-label={label}
      title={label}
      className={`${box} text-ink-muted hover:bg-selected`}
    >
      {icon}
    </Link>
  );
}

function Stat({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className="bg-sunken px-2 py-1.5">
      <dt className="text-[11px] text-ink-subtle">{label}</dt>
      <dd className={`font-semibold ${className}`}>{value}</dd>
    </div>
  );
}

/** Where a bar sits on the 06:00–19:00 strip, widened to fit the day's work. */
type Window = { from: number; span: number };

function dayWindow(entry: OperatorEntry, day: string, timezone: string): Window {
  const times = [
    ...(entry.day?.shifts.flatMap((shift) => [shift.started_at, shift.ended_at]) ?? []),
    ...(entry.day?.visits.flatMap((visit) => [visit.started_at, visit.ended_at]) ?? []),
    ...entry.shifts.flatMap((shift) => [shift.started_at, shift.ended_at]),
  ]
    .filter((at): at is string => at !== null)
    .map((at) => minuteOfDay(at, day, timezone));
  const from = Math.min(6 * 60, ...times.map((m) => Math.floor(m / 60) * 60));
  const until = Math.max(19 * 60, ...times.map((m) => Math.ceil(m / 60) * 60));
  return { from, span: until - from };
}

function place(window: Window, from: number, to: number) {
  return {
    left: `${((from - window.from) / window.span) * 100}%`,
    width: `${(Math.max(to - from, 1) / window.span) * 100}%`,
  };
}

function machinesOf(entry: OperatorEntry, machineName: Map<number, string>) {
  const labels = entry.day
    ? entry.day.shifts.map((shift) => shift.label)
    : entry.shifts.map((shift) => machineName.get(shift.machine_id) ?? "Machine");
  const unique = labels.filter((label, i) => labels.indexOf(label) === i);
  return unique.length ? unique.join(", then ") : "No machine";
}

function OperatorRow({
  entry,
  day,
  farm,
  machineName,
  selected,
  onSelect,
}: {
  entry: OperatorEntry;
  day: string;
  farm: Farm;
  machineName: Map<number, string>;
  selected: boolean;
  onSelect: () => void;
}) {
  const status = operatorStatus(entry);
  const window = dayWindow(entry, day, farm.timezone);
  const visits = entry.day?.visits ?? [];

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? "true" : undefined}
      className={`flex w-full cursor-pointer flex-col gap-1.5 rounded-lg p-2.5 text-left ${
        selected ? "bg-track shadow-[inset_2px_0_0_var(--color-accent)]" : "hover:bg-selected"
      }`}
    >
      <span className="flex items-center gap-2.5">
        <span className="flex size-[30px] flex-none items-center justify-center rounded-full bg-[#3A332C] text-[11px] font-semibold text-[#D9B996]">
          {initials(entry.user.name)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium">{entry.user.name}</span>
          <span className="truncate text-[11.5px] text-ink-subtle">
            {machinesOf(entry, machineName)}
          </span>
        </span>
        <span className="text-[12.5px] font-semibold tabular-nums">
          {hours(fieldMinutes(visits))}
        </span>
      </span>
      <span aria-hidden="true" className="relative block h-1.5 rounded-[3px] bg-sunken">
        {workVisits(visits).map((visit) => (
          <span
            key={visit.started_at}
            className="absolute top-0 h-1.5 min-w-[3px] rounded-[2px]"
            style={{
              ...place(
                window,
                minuteOfDay(visit.started_at, day, farm.timezone),
                minuteOfDay(visit.ended_at, day, farm.timezone),
              ),
              background: visitStatus(visit).dot,
            }}
          />
        ))}
      </span>
      <span className="flex items-center gap-1.5 text-[11.5px]">
        <span
          className="rounded px-1.5 py-px font-medium"
          style={{ background: status.bg, color: status.ink }}
        >
          {status.label}
        </span>
        <span className="flex-1" />
        <span className="text-ink-subtle tabular-nums">
          {entry.day
            ? `Synced ${clock(entry.day.updated_at, farm.timezone)}`
            : entry.shifts.length
              ? "Not synced yet"
              : ""}
        </span>
      </span>
    </button>
  );
}

function OperatorDay({
  entry,
  farm,
  day,
  fields,
  machineName,
  events,
}: {
  entry: OperatorEntry;
  farm: Farm;
  day: string;
  fields: Field[];
  machineName: Map<number, string>;
  events: FieldEvent[];
}) {
  const tracked = entry.day;
  const visits = useMemo(() => tracked?.visits ?? [], [tracked]);
  const [selected, setSelected] = useState<number | null>(() => {
    const open = visits.findIndex((v) => !v.passed_through && v.state === "open");
    return visits.length ? Math.max(open, 0) : null;
  });
  const [showRoute, setShowRoute] = useState(true);
  const at = (time: string) => clock(time, farm.timezone);

  const shifts = tracked?.shifts ?? [];
  const firstStart = shifts[0]?.started_at ?? entry.shifts[0]?.started_at;
  const lastShift = shifts.at(-1) ?? entry.shifts.at(-1);
  const shiftText = firstStart
    ? `${at(firstStart)} – ${lastShift?.ended_at ? at(lastShift.ended_at) : "?"}`
    : "—";

  return (
    <>
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 flex-none items-center gap-2.5 border-b border-line px-3.5">
          <h2 className="text-[15px] font-semibold">{entry.user.name}</h2>
          <span className="text-ink-subtle tabular-nums">Shift {shiftText}</span>
          <span className="flex-1" />
          {tracked && (
            <div
              role="radiogroup"
              aria-label="Map shows"
              className="flex gap-0.5 rounded-md border border-line bg-sunken p-0.5"
            >
              {[
                [true, "Route"],
                [false, "Visits only"],
              ].map(([value, label]) => (
                <button
                  key={String(label)}
                  type="button"
                  role="radio"
                  aria-checked={showRoute === value}
                  onClick={() => setShowRoute(value as boolean)}
                  className={`h-6 cursor-pointer rounded px-2 text-xs font-medium ${
                    showRoute === value ? "bg-track text-ink" : "text-ink-muted"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {tracked ? (
          <>
            <RouteMap
              entry={entry}
              farm={farm}
              fields={fields}
              selected={selected}
              onSelect={setSelected}
              showRoute={showRoute}
            />
            <Timeline
              entry={entry}
              farm={farm}
              day={day}
              fields={fields}
              machineName={machineName}
              events={events}
              selected={selected}
              onSelect={setSelected}
            />
            <VisitTable
              visits={visits}
              shifts={shifts}
              fields={fields}
              at={at}
              selected={selected}
              onSelect={setSelected}
            />
          </>
        ) : (
          <EmptyDay entry={entry} farm={farm} day={day} />
        )}
      </main>

      <aside
        aria-label="Visit details"
        className="flex w-[340px] flex-none flex-col border-l border-line bg-raised"
      >
        {tracked && selected !== null && visits[selected] ? (
          <VisitDetails
            number={selected + 1}
            visit={visits[selected]}
            field={fields.find((f) => f.id === visits[selected].field_id)}
            machine={shifts[shiftAt(shifts, visits[selected].started_at)]?.label ?? "On foot"}
            at={at}
          />
        ) : (
          <p className="m-auto p-8 text-center text-ink-subtle">
            {tracked && visits.length
              ? "Select a visit on the map, timeline or table."
              : "No field visits to show."}
          </p>
        )}
      </aside>
    </>
  );
}

function EmptyDay({ entry, farm, day }: { entry: OperatorEntry; farm: Farm; day: string }) {
  const name = entry.user.name;
  const [title, body] =
    entry.shifts.length === 0
      ? [
          "No shift recorded",
          `${name} did not start a shift on ${dayTitle(day)}, so there is no route or field visit to show.`,
        ]
      : [
          `${name}’s day hasn’t arrived yet`,
          `A shift started at ${clock(entry.shifts[0].started_at, farm.timezone)}, but the phone has not sent the day yet. It appears once the phone is back online; nothing is lost in between.`,
        ];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-ink-subtle">
        <path d="M2 2l20 20M17.5 19H9a7 7 0 0 1-5.6-11.2M8.5 5.3A7 7 0 0 1 15.7 10h1.8a4.5 4.5 0 0 1 3.4 7.4" />
      </svg>
      <p className="text-sm font-semibold">{title}</p>
      <p className="max-w-[380px] text-ink-subtle">{body}</p>
    </div>
  );
}

function RouteMap({
  entry,
  farm,
  fields,
  selected,
  onSelect,
  showRoute,
}: {
  entry: OperatorEntry;
  farm: Farm;
  fields: Field[];
  selected: number | null;
  onSelect: (index: number) => void;
  showRoute: boolean;
}) {
  const tracked = entry.day!;
  const { visits, route, shifts } = tracked;

  const layers = useMemo<MapLayer[]>(() => {
    const visitedColor = new Map<number, string>();
    for (const visit of visits) visitedColor.set(visit.field_id, visitStatus(visit).dot);
    if (selected !== null && visits[selected])
      visitedColor.set(visits[selected].field_id, "#5799D0");

    const layers: MapLayer[] = [
      {
        id: "fields",
        label: "Fields",
        tone: "field",
        fit: false,
        features: fields.map((field) => ({
          id: `field-${field.id}`,
          geometry: field.boundary,
          label: field.name,
          color: visitedColor.get(field.id) ?? "#A09A90",
        })),
      },
    ];
    if (showRoute)
      layers.push({
        id: "route",
        label: "Route",
        tone: "route",
        features: routeLines(route, shifts).map((line, i) => ({
          id: `route-${i}`,
          geometry: {
            type: "LineString",
            coordinates: line.points.map((p) => [p.lng, p.lat]),
          },
          color: line.color,
        })),
      });
    layers.push({
      id: "visits",
      label: "Field visits",
      tone: "pin",
      interactive: true,
      features: visits.flatMap((visit, i) => {
        const field = fields.find((f) => f.id === visit.field_id);
        const position = visitPosition(
          visit,
          route,
          field ? [field.centroid_longitude, field.centroid_latitude] : null,
        );
        if (!position) return [];
        return [
          {
            id: i,
            geometry: { type: "Point" as const, coordinates: position },
            label: field?.name ?? "Field",
            color: visitStatus(visit).dot,
            badge: String(i + 1),
          },
        ];
      }),
    });
    return layers;
  }, [fields, visits, route, shifts, selected, showRoute]);

  const at = (time: string) => clock(time, farm.timezone);

  return (
    <section aria-label="Route map" className="relative min-h-[300px] flex-auto">
      <MapView
        ariaLabel={`${entry.user.name}'s route and field visits`}
        layers={layers}
        selectedId={selected}
        onSelect={(id) => onSelect(Number(id))}
        fitKey={entry.user.id}
      />
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-col gap-[5px] rounded-lg border border-line bg-[rgba(23,29,35,0.92)] px-2.5 py-2 text-xs text-ink">
        {shifts.map((shift, i) => (
          <span key={shift.started_at} className="flex items-center gap-2">
            <span className="h-[3px] w-[18px]" style={{ background: shiftColor(i) }} />
            {shift.label} · {at(shift.started_at)}–{shift.ended_at ? at(shift.ended_at) : "now"}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <Dot color={STATUS.logged.dot} />
          Logged
          <Dot color={STATUS.open.dot} className="ml-1.5" />
          Not logged
          <Dot color={STATUS.passed.dot} className="ml-1.5" />
          Passed
        </span>
        <span className="text-ink-muted tabular-nums">
          {kilometers(route).toFixed(1)} km driven · {hours(fieldMinutes(visits))} on fields
        </span>
      </div>
    </section>
  );
}

function Dot({ color, className = "" }: { color: string; className?: string }) {
  return <span className={`size-3 rounded-full ${className}`} style={{ background: color }} />;
}

function Timeline({
  entry,
  farm,
  day,
  fields,
  machineName,
  events,
  selected,
  onSelect,
}: {
  entry: OperatorEntry;
  farm: Farm;
  day: string;
  fields: Field[];
  machineName: Map<number, string>;
  events: FieldEvent[];
  selected: number | null;
  onSelect: (index: number) => void;
}) {
  const tracked = entry.day!;
  const window = dayWindow(entry, day, farm.timezone);
  const minute = (at: string) => minuteOfDay(at, day, farm.timezone);
  const span = (from: string, to: string | null) =>
    place(window, minute(from), to ? minute(to) : minute(new Date().toISOString()));
  const fieldName = (id: number) => fields.find((f) => f.id === id)?.name ?? "Field";

  const visited = new Set(tracked.visits.map((visit) => visit.field_id));
  const logged = new Set(tracked.visits.map((visit) => visit.event_id));
  // Day-only activities sit at midnight UTC and have no time to place.
  const planned = events.filter(
    (event) =>
      visited.has(event.field_id) &&
      (event.status === "planned" || logged.has(event.id)) &&
      !event.occurred_at.includes("T00:00:00"),
  );
  const ticks = Array.from({ length: window.span / 60 }, (_, i) => window.from / 60 + i);

  return (
    <section aria-label="Day timeline" className="flex-none border-t border-line bg-raised">
      <div className="flex border-b border-line">
        <div className="w-[120px] flex-none border-r border-line" />
        <div className="relative h-6 flex-1 tabular-nums">
          {ticks.map((hour) => (
            <span
              key={hour}
              className="absolute top-0 flex h-6 items-center border-l border-line pl-1 text-[11px] text-ink-subtle"
              style={{ left: `${((hour * 60 - window.from) / window.span) * 100}%` }}
            >
              {String(hour % 24).padStart(2, "0")}
            </span>
          ))}
        </div>
      </div>
      <Lane label="Field visits">
        {tracked.visits.map((visit, i) => {
          const status = visitStatus(visit);
          return (
            <button
              key={visit.started_at}
              type="button"
              onClick={() => onSelect(i)}
              title={`${fieldName(visit.field_id)} ${clock(visit.started_at, farm.timezone)}–${clock(visit.ended_at, farm.timezone)}`}
              className={`absolute top-1.5 flex h-[22px] min-w-1.5 cursor-pointer items-center overflow-hidden rounded border text-ink ${
                selected === i ? "z-[2] shadow-[0_0_0_2px_#F2F5F7]" : ""
              }`}
              style={{ ...span(visit.started_at, visit.ended_at), background: status.bg, borderColor: status.dot }}
            >
              <BarLabel>
                {i + 1} {fieldName(visit.field_id)}
              </BarLabel>
            </button>
          );
        })}
      </Lane>
      <Lane label="Machine">
        {tracked.shifts.map((shift, i) => (
          <Bar
            key={shift.started_at}
            label={shift.label}
            color={shiftColor(i)}
            style={span(shift.started_at, shift.ended_at)}
          />
        ))}
        {tracked.shifts.length === 0 &&
          entry.shifts.map((shift) => (
            <Bar
              key={shift.id}
              label={machineName.get(shift.machine_id) ?? "Machine"}
              color={shiftColor(0)}
              style={span(shift.started_at, shift.ended_at)}
            />
          ))}
      </Lane>
      <Lane label="Planned">
        {planned.map((event) => {
          const end =
            event.ends_at ?? new Date(Date.parse(event.occurred_at) + 3600000).toISOString();
          return (
            <Bar
              key={event.id}
              label={activityLabel(event)}
              color="#D5A85E"
              style={span(event.occurred_at, end)}
            />
          );
        })}
      </Lane>
    </section>
  );
}

function Lane({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex h-[34px] border-b border-[#252E37]">
      <div className="flex w-[120px] flex-none items-center border-r border-line px-3 text-xs text-ink-muted">
        {label}
      </div>
      <div className="relative flex-1 overflow-hidden">{children}</div>
    </div>
  );
}

function Bar({
  label,
  color,
  style,
}: {
  label: string;
  color: string;
  style: React.CSSProperties;
}) {
  return (
    <span
      title={label}
      className="absolute top-1.5 flex h-[22px] items-center overflow-hidden rounded border text-ink"
      style={{ ...style, borderColor: color, background: `${color}33` }}
    >
      <BarLabel>{label}</BarLabel>
    </span>
  );
}

function BarLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="overflow-hidden px-[5px] text-[11px] font-medium whitespace-nowrap">
      {children}
    </span>
  );
}

function VisitTable({
  visits,
  shifts,
  fields,
  at,
  selected,
  onSelect,
}: {
  visits: DayVisit[];
  shifts: NonNullable<OperatorEntry["day"]>["shifts"];
  fields: Field[];
  at: (time: string) => string;
  selected: number | null;
  onSelect: (index: number) => void;
}) {
  const cell = "h-[34px] border-b border-[#252E37] px-2.5 whitespace-nowrap";
  const head =
    "sticky top-0 z-[1] h-7 border-b border-line bg-head px-2.5 text-left text-[11.5px] font-medium whitespace-nowrap text-ink-subtle";

  if (visits.length === 0)
    return (
      <p className="h-[120px] flex-none border-t border-line p-4 text-ink-subtle">
        No field visits were detected on this day.
      </p>
    );

  return (
    <div className="h-[214px] flex-none overflow-auto border-t border-line">
      <table className="w-full border-separate border-spacing-0 text-[12.5px]">
        <thead>
          <tr>
            <th scope="col" className={`${head} w-[4%]`}>#</th>
            <th scope="col" className={`${head} w-[18%]`}>Field</th>
            <th scope="col" className={`${head} w-[16%]`}>In – out</th>
            <th scope="col" className={`${head} w-[9%] text-right`}>Time</th>
            <th scope="col" className={`${head} w-[19%]`}>Machine</th>
            <th scope="col" className={`${head} w-[34%]`}>Result</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((visit, i) => {
            const status = visitStatus(visit);
            const isSelected = selected === i;
            const bg = isSelected ? "bg-track" : "group-hover:bg-[#232C35]";
            return (
              <tr
                key={visit.started_at}
                onClick={() => onSelect(i)}
                aria-selected={isSelected}
                className="group cursor-pointer"
              >
                <td className={`${cell} ${bg} font-semibold tabular-nums`}>
                  <button type="button" onClick={() => onSelect(i)} className="cursor-pointer" aria-label={`Show visit ${i + 1}`}>
                    {i + 1}
                  </button>
                </td>
                <td className={`${cell} ${bg} font-medium`}>
                  {fields.find((f) => f.id === visit.field_id)?.name ?? "Field"}
                </td>
                <td className={`${cell} ${bg} text-ink-muted tabular-nums`}>
                  {at(visit.started_at)} – {at(visit.ended_at)}
                </td>
                <td className={`${cell} ${bg} text-right tabular-nums`}>
                  {duration(minutesBetween(visit.started_at, visit.ended_at))}
                </td>
                <td className={`${cell} ${bg} text-ink-muted`}>
                  {shifts[shiftAt(shifts, visit.started_at)]?.label ?? "On foot"}
                </td>
                <td className={`${cell} ${bg}`}>
                  <span
                    className="inline-flex h-5 items-center rounded px-[7px] text-[11.5px] font-medium"
                    style={{ background: status.bg, color: status.ink }}
                  >
                    {visit.state === "logged" && visit.logged_as && !visit.passed_through
                      ? `Logged · ${visit.logged_as}`
                      : status.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function VisitDetails({
  number,
  visit,
  field,
  machine,
  at,
}: {
  number: number;
  visit: DayVisit;
  field: Field | undefined;
  machine: string;
  at: (time: string) => string;
}) {
  const status = visitStatus(visit);
  const outside = Math.round(visit.outside_seconds / 60);
  const rows: [string, string][] = [
    ["First entry", at(visit.started_at)],
    ["Last exit", at(visit.ended_at)],
    ["Duration", duration(minutesBetween(visit.started_at, visit.ended_at))],
    [
      "Short exits",
      visit.passed_through
        ? "—"
        : visit.exits
          ? `${visit.exits} · ${outside} min total`
          : "None",
    ],
    ["Machine", machine],
    ["Planned", visit.planned ?? "—"],
    ["Logged as", visit.state === "logged" ? (visit.logged_as ?? "Logged") : "—"],
  ];

  return (
    <>
      <div className="flex flex-col gap-2 border-b border-line px-4 pt-3.5 pb-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex size-[26px] items-center justify-center rounded-full text-xs font-bold text-[#12180F]"
            style={{ background: status.dot }}
          >
            {number}
          </span>
          <div className="flex-1">
            <p className="text-[11.5px] text-ink-subtle">Field visit · detected by GPS</p>
            <h2 className="text-[17px] leading-[22px] font-semibold">{field?.name ?? "Field"}</h2>
          </div>
        </div>
        <span
          className="inline-flex h-[22px] items-center self-start rounded px-2 text-xs font-medium"
          style={{ background: status.bg, color: status.ink }}
        >
          {status.label}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 overflow-auto px-4 py-3.5">
        <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-2 gap-y-2 text-[12.5px]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-ink-subtle">{label}</dt>
              <dd className={`tabular-nums ${label === "Duration" ? "font-semibold" : ""}`}>{value}</dd>
            </div>
          ))}
        </dl>
        {!visit.passed_through && visit.state === "open" && (
          <div className="flex flex-col gap-1 rounded-lg border border-[#5A4A2A] bg-[#2A2A24] p-3">
            <span className="text-[12.5px] font-semibold text-[#E6C48A]">
              Not logged by the operator
            </span>
            <span className="text-xs leading-[17px] text-ink-muted">
              Their phone reminds them at the end of the day to log it or mark it
              as not work.
            </span>
          </div>
        )}
        <p className="text-[11.5px] leading-4 text-ink-subtle">
          Visit = first entry to last exit. Exits under 5 min and within 60 m of
          the edge count as turning and stay in the visit. Under 3 min at road
          speed counts as passing through.
        </p>
      </div>
    </>
  );
}
