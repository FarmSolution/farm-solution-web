"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { farmEvents } from "@/actions/events";
import type { FieldEvent, Season } from "@/lib/api";

import type { WorkspaceField } from "../types";
import {
  ACTIVITY_GROUPS,
  activityColor,
  activityLabel,
  addDays,
  daysBetween,
  endDay,
  formatDay,
  formatSpan,
  startDay,
  todayIso,
} from "./activity-types";

type Scale = "season" | "month";

const NAME_WIDTH = 200;
const DAY_WIDTH: Record<Scale, number> = { season: 3.2, month: 34 };
const LANE_HEIGHT = 20;
/** The sticky month or day header above the rows. */
const HEADER_HEIGHT = 32;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function FieldTimeline({
  farmId,
  fields,
  seasons,
  season,
  version,
  onOpen,
  selectedId = null,
  onSelectField,
  className = "min-h-[420px] rounded-lg border border-line",
}: {
  farmId: number;
  fields: WorkspaceField[];
  seasons: Season[];
  /** The season the window opens on: the one picked in the header. */
  season: Season | null;
  /** Bumped when activities change elsewhere, to load the window again. */
  version: number;
  onOpen: (fieldId: number, eventId: number) => void;
  /** The field picked elsewhere: its row is highlighted and scrolled into view. */
  selectedId?: number | null;
  onSelectField?: (fieldId: number) => void;
  /** Size and frame; the map page docks it without a border. */
  className?: string;
}) {
  const [scale, setScale] = useState<Scale>("season");
  const [offset, setOffset] = useState(0);
  const [today] = useState(todayIso);
  const scroller = useRef<HTMLDivElement>(null);
  const { from, to, label } = useMemo(
    () => timelineWindow(scale, offset, today, season, seasons),
    [scale, offset, today, season, seasons],
  );

  const key = `${from}|${to}|${version}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    events: FieldEvent[] | null;
  }>({ key: "", events: null });
  useEffect(() => {
    let current = true;
    farmEvents(farmId, from, to)
      .then((events) => current && setLoaded({ key, events }))
      .catch(() => current && setLoaded({ key, events: null }));
    return () => {
      current = false;
    };
  }, [farmId, from, to, key]);
  const events = loaded.key === key ? loaded.events : undefined;

  // Row heights change as activities load, so measure again once they are in.
  useEffect(() => {
    const box = scroller.current;
    const row =
      selectedId === null
        ? null
        : box?.querySelector<HTMLElement>(`[data-field-id="${selectedId}"]`);
    if (!box || !row) return;
    const top = row.offsetTop - HEADER_HEIGHT;
    const bottom = row.offsetTop + row.offsetHeight;
    if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }, [selectedId, events, fields]);

  const byField = useMemo(() => {
    const grouped = new Map<number, FieldEvent[]>();
    for (const event of events ?? [])
      grouped.set(event.field_id, [
        ...(grouped.get(event.field_id) ?? []),
        event,
      ]);
    return grouped;
  }, [events]);

  const dayWidth = DAY_WIDTH[scale];
  const days = daysBetween(from, to) + 1;
  const trackWidth = days * dayWidth;
  const x = (day: string) => daysBetween(from, day) * dayWidth;
  const todayVisible = today >= from && today <= to;

  return (
    <section
      aria-label="Activity timeline"
      className={`flex flex-col overflow-hidden bg-raised ${className}`}
    >
      <div className="flex flex-none flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <div className="flex items-center rounded-md border border-line-strong">
          <NavButton
            label="Previous"
            onClick={() => setOffset((value) => value - 1)}
            path="m15 18-6-6 6-6"
          />
          <button
            type="button"
            onClick={() => setOffset(0)}
            className="h-7 cursor-pointer border-x border-line-strong px-2.5 text-[12px] font-medium hover:bg-hover"
          >
            Today
          </button>
          <NavButton
            label="Next"
            onClick={() => setOffset((value) => value + 1)}
            path="m9 18 6-6-6-6"
          />
        </div>
        <h2 className="text-[13px] font-semibold">{label}</h2>
        {events === undefined && (
          <span className="text-[12px] text-ink-subtle">Loading…</span>
        )}
        {events === null && (
          <span className="text-[12px] text-danger-ink">
            The activities couldn&apos;t be loaded.
          </span>
        )}
        <span className="flex-1" />
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink-muted">
          {Object.values(ACTIVITY_GROUPS).map((group) => (
            <li key={group.label} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm"
                style={{ background: group.color }}
                aria-hidden="true"
              />
              {group.label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-sm border border-dashed border-warning bg-warning-soft"
              aria-hidden="true"
            />
            Planned
          </li>
        </ul>
        <div
          role="radiogroup"
          aria-label="Scale"
          className="flex rounded-md border border-line-strong p-0.5"
        >
          {(["season", "month"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scale === value}
              onClick={() => {
                setScale(value);
                setOffset(0);
              }}
              className={`h-6 cursor-pointer rounded px-2 text-[12px] font-medium capitalize ${
                scale === value
                  ? "bg-selected text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-auto">
        <div className="relative" style={{ width: NAME_WIDTH + trackWidth }}>
          <div className="sticky top-0 z-20 flex h-8 border-b border-line bg-head">
            <div
              className="sticky left-0 z-10 flex flex-none items-center border-r border-line bg-head px-3 text-[11.5px] font-medium text-ink-muted"
              style={{ width: NAME_WIDTH }}
            >
              Field
            </div>
            <div className="relative" style={{ width: trackWidth }}>
              {ticks(scale, from, to).map((tick) => (
                <span
                  key={tick.day}
                  className="absolute inset-y-0 flex items-center border-l border-line-soft pl-1.5 text-[11px] whitespace-nowrap text-ink-subtle tabular-nums"
                  style={{
                    left: x(tick.day),
                    width: scale === "month" ? dayWidth : undefined,
                  }}
                >
                  {tick.label}
                </span>
              ))}
            </div>
          </div>

          {fields.length === 0 && (
            <p className="sticky left-0 p-4 text-[12.5px] text-ink-subtle">
              No fields match the filter.
            </p>
          )}

          {fields.map((field) => {
            const lanes = packLanes(byField.get(field.id) ?? []);
            return (
              <div
                key={field.id}
                data-field-id={field.id}
                aria-current={field.id === selectedId || undefined}
                className="group/row flex border-b border-line-soft last:border-b-0 aria-[current]:bg-selected"
              >
                <button
                  type="button"
                  onClick={() => onSelectField?.(field.id)}
                  disabled={!onSelectField}
                  className="sticky left-0 z-10 flex flex-none flex-col justify-center border-r border-l-2 border-r-line border-l-transparent bg-raised px-3 py-1.5 text-left enabled:cursor-pointer enabled:hover:bg-hover group-aria-[current]/row:border-l-accent group-aria-[current]/row:bg-selected"
                  style={{ width: NAME_WIDTH }}
                >
                  <span className="truncate text-[12.5px] font-medium">
                    {field.name}
                  </span>
                  <span className="truncate text-[11px] text-ink-subtle">
                    {[field.code, field.crop].filter(Boolean).join(" · ")}
                  </span>
                </button>
                <div
                  className="relative"
                  style={{
                    width: trackWidth,
                    height: Math.max(1, lanes.length) * LANE_HEIGHT + 16,
                  }}
                >
                  {lanes.flatMap((lane, index) =>
                    lane.map((event) => {
                      const start =
                        startDay(event) < from ? from : startDay(event);
                      const end = endDay(event) > to ? to : endDay(event);
                      const width = Math.max(
                        (daysBetween(start, end) + 1) * dayWidth,
                        8,
                      );
                      const planned = event.status === "planned";
                      const name = activityLabel(event);
                      return (
                        <button
                          key={event.id}
                          type="button"
                          onClick={() => onOpen(field.id, event.id)}
                          title={`${name} · ${formatSpan(event)}${planned ? " · planned" : ""}`}
                          aria-label={`${field.name}: ${name}, ${formatSpan(event)}${planned ? ", planned" : ""}`}
                          className={`absolute h-4 cursor-pointer overflow-hidden rounded-[3px] px-1 text-left text-[10.5px] leading-4 font-medium whitespace-nowrap hover:brightness-95 focus-visible:outline-2 focus-visible:outline-focus ${
                            planned
                              ? "border border-dashed border-warning bg-warning-soft text-warning-ink"
                              : "text-white"
                          }`}
                          style={{
                            left: x(start),
                            width,
                            top: 8 + index * LANE_HEIGHT,
                            background: planned
                              ? undefined
                              : activityColor(event.event_type),
                          }}
                        >
                          {width > 44 ? name : null}
                        </button>
                      );
                    }),
                  )}
                </div>
              </div>
            );
          })}

          {todayVisible && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-danger"
              style={{ left: NAME_WIDTH + x(today) + dayWidth / 2 }}
            />
          )}
        </div>
      </div>
    </section>
  );
}

function NavButton({
  label,
  path,
  onClick,
}: {
  label: string;
  path: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-7 w-7 cursor-pointer place-items-center hover:bg-hover"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
}

/** The season or month `offset` steps from the current one. */
function timelineWindow(
  scale: Scale,
  offset: number,
  today: string,
  active: Season | null,
  seasons: Season[],
) {
  if (scale === "month") {
    const [year, month] = today.split("-").map(Number);
    const first = new Date(Date.UTC(year, month - 1 + offset, 1));
    const from = first.toISOString().slice(0, 10);
    const to = addDays(
      new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1))
        .toISOString()
        .slice(0, 10),
      -1,
    );
    return {
      from,
      to,
      label: `${MONTHS[first.getUTCMonth()]} ${first.getUTCFullYear()}`,
    };
  }

  // Without a season, the agricultural year (1 Oct – 30 Sep) holding today.
  const year = Number(today.slice(0, 4));
  const base = active ?? {
    starts_on:
      today.slice(5) >= "10-01" ? `${year}-10-01` : `${year - 1}-10-01`,
    ends_on: today.slice(5) >= "10-01" ? `${year + 1}-09-30` : `${year}-09-30`,
  };
  const from = shiftYears(base.starts_on, offset);
  const to = shiftYears(base.ends_on, offset);
  const season = seasons.find(
    (season) => season.starts_on === from && season.ends_on === to,
  );
  return {
    from,
    to,
    label: season
      ? `Season ${season.name}`
      : `${formatDay(from, true)} – ${formatDay(to, true)}`,
  };
}

function shiftYears(day: string, years: number) {
  return `${Number(day.slice(0, 4)) + years}${day.slice(4)}`.replace(
    /-02-29$/,
    "-02-28",
  );
}

function ticks(scale: Scale, from: string, to: string) {
  if (scale === "month") {
    return Array.from({ length: daysBetween(from, to) + 1 }, (_, index) => {
      const day = addDays(from, index);
      return { day, label: String(Number(day.slice(8))) };
    });
  }
  const result: { day: string; label: string }[] = [];
  let day = `${from.slice(0, 7)}-01`;
  if (day < from) day = nextMonth(day);
  for (; day <= to; day = nextMonth(day)) {
    const month = Number(day.slice(5, 7));
    result.push({
      day,
      label:
        month === 1 || result.length === 0
          ? `${MONTHS[month - 1]} ${day.slice(0, 4)}`
          : MONTHS[month - 1],
    });
  }
  return result;
}

function nextMonth(day: string) {
  const [year, month] = day.split("-").map(Number);
  return month === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(month + 1).padStart(2, "0")}-01`;
}

/** Spreads overlapping activities over lanes, so no bar hides another. */
function packLanes(events: FieldEvent[]) {
  const lanes: FieldEvent[][] = [];
  for (const event of [...events].sort((a, b) =>
    startDay(a).localeCompare(startDay(b)),
  )) {
    const lane = lanes.find(
      (lane) => endDay(lane[lane.length - 1]) < startDay(event),
    );
    if (lane) lane.push(event);
    else lanes.push([event]);
  }
  return lanes;
}
