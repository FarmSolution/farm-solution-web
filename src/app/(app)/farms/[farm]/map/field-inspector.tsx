"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { saveCropPlan } from "@/actions/crop-plan";

import { formatHectares } from "@/features/gis";
import type { Crop, Season } from "@/lib/api";
import { useFarmHref } from "@/lib/use-farm-href";

import { FieldActivities } from "../fields/activities/field-activities";
import { STATUS_BADGES, STATUS_LABELS } from "../fields/types";
import { SeasonComparison } from "./season-comparison";
import type { MapField } from "./types";

export type InspectorTab = "overview" | "activities" | "seasons";

export function FieldInspector({
  farmId,
  field,
  color,
  season,
  seasons,
  crops,
  initialTab,
  openEventId,
  onNewActivity,
  onEdit,
  onClose,
  onActivitiesChanged,
}: {
  farmId: number;
  field: MapField;
  color: string;
  /** The season picked in the header. */
  season: Season | null;
  seasons: Season[];
  crops: Crop[];
  initialTab: InspectorTab;
  openEventId: number | "new" | null;
  onNewActivity: () => void;
  onEdit: () => void;
  onClose: () => void;
  onActivitiesChanged: () => void;
}) {
  const [tab, setTab] = useState(initialTab);
  const [activityCount, setActivityCount] = useState<number | null>(null);
  const metadata = Object.entries(field.metadata ?? {}).filter(
    ([, value]) => value !== null && value !== "",
  );

  return (
    <aside
      aria-label="Field inspector"
      className="fixed inset-0 z-[1100] flex flex-col border-l border-line bg-raised sm:static sm:z-auto sm:w-[380px] sm:flex-none"
    >
      <div className="flex flex-none flex-col gap-3 border-b border-line px-4 pt-3 pb-0">
        <div className="flex items-start gap-2">
          <span
            className="mt-1 h-8 w-1 flex-none rounded-full"
            style={{ background: color }}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] text-ink-subtle">
              {field.code ? `Code ${field.code}` : "No code"}
            </p>
            <h2 className="truncate text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">
              {field.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            title="Close  Esc"
            className="grid size-7 cursor-pointer place-items-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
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
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="flex h-6 items-center gap-1.5 rounded-md bg-neutral-soft px-2 text-neutral-ink">
            <span
              className="size-2 rounded-sm"
              style={{ background: color }}
              aria-hidden="true"
            />
            {field.crop ?? (season ? `No crop in ${season.name}` : "No season")}
          </span>
          <span
            className={`flex h-6 items-center rounded-md px-2 font-medium ${STATUS_BADGES[field.status]}`}
          >
            {STATUS_LABELS[field.status]}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line">
          <Stat
            label="Measured"
            value={formatHectares(field.area_hectares)}
            unit="ha"
          />
          <Stat
            label="Activities"
            value={activityCount === null ? "…" : String(activityCount)}
            unit={activityCount === 1 ? "entry" : "entries"}
          />
        </dl>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onNewActivity}
            className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover"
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
          <button
            type="button"
            onClick={onEdit}
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-line-strong px-3 text-[12.5px] font-medium hover:bg-hover"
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
              <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
            Edit field &amp; shape
          </button>
        </div>

        <div role="tablist" aria-label="Field sections" className="flex gap-4">
          {(
            [
              ["overview", "Overview", null],
              ["activities", "Activities", activityCount],
              ["seasons", "Seasons", null],
            ] as const
          ).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={`-mb-px h-9 cursor-pointer border-b-2 text-[12.5px] font-medium ${
                tab === value
                  ? "border-accent text-ink"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {label}
              {count !== null && (
                <span className="ml-1.5 font-normal text-ink-subtle tabular-nums">
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div
        role="tabpanel"
        hidden={tab !== "overview"}
        className="min-h-0 flex-1 overflow-y-auto p-4 [&[hidden]]:hidden"
      >
        <section className="flex flex-col gap-2">
          <h3 className="text-[11.5px] font-medium text-ink-subtle">
            Field details
          </h3>
          <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
            <dt className="text-ink-subtle">Crop</dt>
            <dd>
              {season ? (
                <CropPicker
                  farmId={farmId}
                  field={field}
                  season={season}
                  crops={crops}
                />
              ) : (
                (field.crop ?? "—")
              )}
            </dd>
            <dt className="text-ink-subtle">Season</dt>
            <dd>{season?.name ?? "No season"}</dd>
            <dt className="text-ink-subtle">Area</dt>
            <dd className="tabular-nums">
              {formatHectares(field.area_hectares)} ha
            </dd>
            <dt className="text-ink-subtle">Centroid</dt>
            <dd className="tabular-nums">
              {field.centroid_latitude.toFixed(5)},{" "}
              {field.centroid_longitude.toFixed(5)}
            </dd>
          </dl>
        </section>

        <section className="mt-5 flex flex-col gap-2">
          <h3 className="text-[11.5px] font-medium text-ink-subtle">Notes</h3>
          <p className="text-[12.5px] whitespace-pre-line text-ink-muted">
            {field.notes || "No notes yet."}
          </p>
        </section>

        {metadata.length > 0 && (
          <section className="mt-5 flex flex-col gap-2">
            <h3 className="text-[11.5px] font-medium text-ink-subtle">
              Imported attributes · {metadata.length}
            </h3>
            <dl className="grid grid-cols-[minmax(0,140px)_1fr] gap-x-3 gap-y-1 text-[12px]">
              {metadata.map(([key, value]) => (
                <div key={key} className="contents">
                  <dt
                    className="truncate font-mono text-[11px] leading-[18px] text-ink-subtle"
                    title={key}
                  >
                    {key}
                  </dt>
                  <dd className="break-words">{String(value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>

      {/* Kept mounted, so the activity count shows before the tab is opened. */}
      <div
        role="tabpanel"
        hidden={tab !== "activities"}
        className="flex min-h-0 flex-1 flex-col [&[hidden]]:hidden"
      >
        <FieldActivities
          farmId={farmId}
          fieldId={field.id}
          fieldHectares={Number(field.area_hectares)}
          season={season && { id: season.id, name: season.name }}
          openEventId={openEventId}
          onCountChange={setActivityCount}
          onChanged={onActivitiesChanged}
        />
      </div>

      {tab === "seasons" && (
        <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
          <SeasonComparison
            farmId={farmId}
            fieldId={field.id}
            seasons={seasons}
            viewed={season}
          />
        </div>
      )}
    </aside>
  );
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="flex flex-col gap-0.5 bg-raised px-3 py-2">
      <dt className="text-[11px] text-ink-subtle">{label}</dt>
      <dd className="text-[15px] font-semibold tabular-nums">
        {value}{" "}
        <span className="text-[11px] font-normal text-ink-subtle">{unit}</span>
      </dd>
    </div>
  );
}

/** Sets the field's crop for the season shown; the whole farm is planned on the Crop plan page. */
function CropPicker({
  farmId,
  field,
  season,
  crops,
}: {
  farmId: number;
  field: MapField;
  season: Season;
  crops: Crop[];
}) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState<string | null>(null);
  const href = useFarmHref();

  return (
    <span className="flex flex-col gap-1">
      <select
        value={field.crop_id ?? ""}
        disabled={pending}
        aria-label={`Crop on ${field.name} in ${season.name}`}
        onChange={(event) => {
          const crop_id = event.target.value
            ? Number(event.target.value)
            : null;
          setFailed(null);
          startTransition(async () => {
            // The page reloads with the new crop, recolouring the map and legend.
            const result = await saveCropPlan(farmId, season.id, [
              { field_id: field.id, crop_id },
            ]);
            if (!result.ok) setFailed(result.message);
          });
        }}
        className="h-7 w-full rounded-md border border-line bg-raised px-1.5 text-[12.5px] focus:border-focus focus:outline-none disabled:opacity-60"
      >
        <option value="">No crop in {season.name}</option>
        {crops
          .filter((crop) => !crop.archived || crop.id === field.crop_id)
          .map((crop) => (
            <option key={crop.id} value={crop.id}>
              {crop.name}
            </option>
          ))}
      </select>
      {failed && <span className="text-xs text-danger-ink">{failed}</span>}
      <Link
        href={href("/crop-plan")}
        className="text-[11.5px] text-ink-subtle hover:text-ink"
      >
        Plan every field&apos;s crop →
      </Link>
    </span>
  );
}
