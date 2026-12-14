"use client";

import { useEffect, useState, useTransition } from "react";

import { fieldEvents } from "@/actions/events";
import { fieldPerformance } from "@/actions/fields";
import { viewSeason } from "@/actions/seasons";
import type {
  FieldEvent,
  Season,
  SeasonPerformance,
  SeasonStatus,
  YieldUnit,
} from "@/lib/api";
import { formatSeasonDates } from "@/lib/season-defaults";

import { trimDecimal } from "../fields/activities/activity-types";

const UNIT_LABELS: Record<YieldUnit, string> = {
  t: "t",
  kg: "kg",
  bale: "bales",
  m3: "m³",
};
const STATUS: Record<SeasonStatus, { label: string; badge: string }> = {
  active: { label: "Active", badge: "bg-accent-soft text-accent-soft-ink" },
  planned: { label: "Planning", badge: "bg-warning-soft text-warning-ink" },
  closed: { label: "Archive", badge: "bg-neutral-soft text-neutral-ink" },
};

type Loaded = { performance: SeasonPerformance[]; events: FieldEvent[] };

/** One field across every season: crops, work and yields side by side, newest first. */
export function SeasonComparison({
  farmId,
  fieldId,
  seasons,
  viewed,
}: {
  farmId: number;
  fieldId: number;
  seasons: Season[];
  viewed: Season | null;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let current = true;
    Promise.all([
      fieldPerformance(farmId, fieldId),
      fieldEvents(farmId, fieldId),
    ])
      .then(
        ([performance, events]) =>
          current && setLoaded({ performance: performance.seasons, events }),
      )
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [farmId, fieldId]);

  if (failed)
    return (
      <p className="p-4 text-[12.5px] text-danger-ink">
        The season history couldn&apos;t be loaded.
      </p>
    );
  if (!loaded)
    return (
      <p className="p-4 text-[12.5px] text-ink-subtle">
        Loading the season history…
      </p>
    );

  const sorted = [...seasons].sort((a, b) =>
    b.starts_on.localeCompare(a.starts_on),
  );
  if (sorted.length === 0) {
    return (
      <p className="p-4 text-[12.5px] text-ink-subtle">
        Add seasons in Settings to compare this field from year to year.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-2 p-4" aria-busy={pending || undefined}>
      {sorted.map((season) => {
        const record = loaded.performance.find(
          (block) => block.season_id === season.id,
        );
        const events = loaded.events.filter(
          (event) => event.season_id === season.id,
        );
        const done = events.filter((event) => event.status === "done").length;
        const planned = events.length - done;
        const isViewed = season.id === viewed?.id;
        const empty = !record && events.length === 0;

        return (
          <li
            key={season.id}
            aria-current={isViewed || undefined}
            className={`rounded-md border p-3 ${isViewed ? "border-accent bg-selected" : "border-line"}`}
          >
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold">{season.name}</span>
              <span
                className={`rounded px-1.5 py-px text-[11px] font-medium ${STATUS[season.status].badge}`}
              >
                {STATUS[season.status].label}
              </span>
              <span className="flex-1" />
              {isViewed ? (
                <span className="text-[11px] text-ink-subtle">Showing</span>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    startTransition(() =>
                      viewSeason(season.status === "active" ? null : season.id),
                    )
                  }
                  className="cursor-pointer text-[11.5px] font-medium text-accent hover:underline"
                >
                  Show this season
                </button>
              )}
            </div>
            <p className="text-[11px] text-ink-subtle tabular-nums">
              {formatSeasonDates(season)}
            </p>

            {empty ? (
              <p className="mt-2 text-[12px] text-ink-subtle">
                No crop or activity recorded.
              </p>
            ) : (
              <dl className="mt-2 grid grid-cols-[88px_1fr] gap-x-3 gap-y-1 text-[12px]">
                <dt className="text-ink-subtle">Crop</dt>
                <dd>{record?.crops.length ? record.crops.join(", ") : "—"}</dd>
                <dt className="text-ink-subtle">Activities</dt>
                <dd className="tabular-nums">
                  {done} done{planned > 0 ? ` · ${planned} planned` : ""}
                </dd>
                {record &&
                  (record.cuts.length > 0 ||
                    record.baling_count > 0 ||
                    record.harvest_count > 0) && (
                    <>
                      <dt className="text-ink-subtle">Passes</dt>
                      <dd className="tabular-nums">
                        {[
                          record.cuts.length > 0 &&
                            `${record.cuts.length} ${record.cuts.length === 1 ? "cut" : "cuts"}`,
                          record.baling_count > 0 &&
                            `${record.baling_count} baling`,
                          record.harvest_count > 0 &&
                            `${record.harvest_count} harvest`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </dd>
                    </>
                  )}
                <dt className="text-ink-subtle">Yield</dt>
                <dd className="flex flex-col gap-0.5">
                  {record?.yields.length ? (
                    record.yields.map((total) => {
                      const change = record.changes_versus_previous.find(
                        (item) => item.unit === total.unit,
                      );
                      return (
                        <span
                          key={total.unit}
                          className="flex flex-wrap items-baseline gap-x-2 tabular-nums"
                        >
                          <span className="font-medium">
                            {trimDecimal(total.quantity)}{" "}
                            {UNIT_LABELS[total.unit]}
                          </span>
                          {total.quantity_per_hectare && (
                            <span className="text-ink-subtle">
                              {trimDecimal(
                                Number(total.quantity_per_hectare).toFixed(2),
                              )}{" "}
                              {UNIT_LABELS[total.unit]}/ha
                            </span>
                          )}
                          {change && (
                            <Change percent={Number(change.percent)} />
                          )}
                        </span>
                      );
                    })
                  ) : (
                    <span className="text-ink-subtle">Not recorded</span>
                  )}
                </dd>
              </dl>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Change({ percent }: { percent: number }) {
  const up = percent >= 0;
  return (
    <span
      title="Compared with the season before"
      className={`rounded px-1 text-[11px] font-medium ${up ? "bg-accent-soft text-accent-soft-ink" : "bg-danger-bg text-danger-ink"}`}
    >
      {up ? "▲" : "▼"} {Math.abs(percent).toFixed(1)}%
    </span>
  );
}
