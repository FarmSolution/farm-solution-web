"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Toast } from "@/components/app/toast";
import {
  formatHectares,
  MapView,
  type FeatureId,
  type MapLayer,
} from "@/features/gis";
import {
  FIELD_STATUSES,
  type Crop,
  type Farm,
  type FieldStatus,
  type Season,
} from "@/lib/api";

import { FieldTimeline } from "../fields/activities/field-timeline";
import { rememberTimelineOpen } from "./timeline-cookie";
import { FieldEditor } from "../fields/field-editor";
import { ImportDialog } from "../fields/import-dialog";
import { STATUS_LABELS } from "../fields/types";
import { FieldInspector, type InspectorTab } from "./field-inspector";
import type { MapField } from "./types";

const NO_CROP = "none";
const NO_CROP_COLOR = "#A09A90";

type CropGroup = {
  key: string;
  label: string;
  color: string;
  fields: MapField[];
  hectares: number;
};

export function MapWorkspace({
  farm,
  seasons,
  season,
  crops,
  fields,
  timelineOpen: initiallyOpen,
}: {
  farm: Farm;
  seasons: Season[];
  /** The season picked in the header: crops, timeline and summaries follow it. */
  season: Season | null;
  crops: Crop[];
  fields: MapField[];
  /** Whether the timeline dock was left open last time. */
  timelineOpen: boolean;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [inspector, setInspector] = useState<{
    tab: InspectorTab;
    eventId: number | "new" | null;
    nonce: number;
  }>({
    tab: "overview",
    eventId: null,
    nonce: 0,
  });
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<FieldStatus | "all">("all");
  const [cropFilter, setCropFilter] = useState<string | null>(null);
  const [timelineOpen, setTimelineOpen] = useState(initiallyOpen);
  const [onlySelected, setOnlySelected] = useState(false);
  const [eventsVersion, setEventsVersion] = useState(0);
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);

  const cropById = useMemo(
    () => new Map(crops.map((crop) => [crop.id, crop])),
    [crops],
  );
  const colorOf = useCallback(
    (field: MapField) =>
      (field.crop_id ? cropById.get(field.crop_id)?.color : null) ??
      field.color ??
      NO_CROP_COLOR,
    [cropById],
  );
  const cropKey = (field: MapField) =>
    field.crop_id ? String(field.crop_id) : NO_CROP;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return fields.filter(
      (field) =>
        (status === "all" || field.status === status) &&
        (cropFilter === null || cropKey(field) === cropFilter) &&
        (!needle ||
          [
            field.name,
            field.code,
            field.crop,
            ...Object.values(field.metadata ?? {}).map(String),
          ].some((value) => value?.toLowerCase().includes(needle))),
    );
  }, [fields, query, status, cropFilter]);

  // The legend counts every field, so a crop filter can be switched off from it again.
  const groups = useMemo(() => groupByCrop(fields, colorOf), [fields, colorOf]);
  const visibleGroups = useMemo(
    () => groupByCrop(visible, colorOf),
    [visible, colorOf],
  );

  const selected =
    selectedId === null
      ? null
      : (fields.find((field) => field.id === selectedId) ?? null);
  const editingField =
    typeof editing === "number"
      ? (fields.find((field) => field.id === editing) ?? null)
      : null;

  const layers: MapLayer[] = useMemo(
    () => [
      {
        id: "fields",
        label: "Field boundaries",
        tone: "field",
        interactive: true,
        features: visible.map((field) => ({
          id: field.id,
          geometry: field.boundary,
          label: field.name,
          color: colorOf(field),
        })),
      },
    ],
    [visible, colorOf],
  );

  const select = useCallback(
    (
      id: FeatureId | null,
      tab: InspectorTab = "overview",
      eventId: number | "new" | null = null,
    ) => {
      setSelectedId(id === null ? null : Number(id));
      setEditing(null);
      setInspector((current) => ({
        tab,
        eventId,
        nonce: eventId === null ? current.nonce : current.nonce + 1,
      }));
    },
    [],
  );
  const onMapSelect = useCallback((id: FeatureId) => select(id), [select]);
  const reloadTimeline = useCallback(
    () => setEventsVersion((version) => version + 1),
    [],
  );
  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = target.closest(
        "input, textarea, select, [contenteditable=true], dialog",
      );
      if (event.key === "/" && !typing) {
        event.preventDefault();
        search.current?.focus();
      } else if (
        event.key === "Escape" &&
        editing === null &&
        selectedId !== null &&
        !typing
      ) {
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, selectedId]);

  const timelineFields = onlySelected && selected ? [selected] : visible;

  return (
    <div className="flex min-w-0 flex-1">
      <aside
        aria-label="Fields"
        className="hidden w-[300px] flex-none flex-col border-r border-line bg-raised md:flex"
      >
        <div className="flex h-11 flex-none items-center gap-2 border-b border-line pr-2 pl-4">
          <h1 className="text-[13px] font-semibold">Fields</h1>
          <span className="text-xs text-ink-subtle tabular-nums">
            {fields.length} · {formatHectares(total(fields))} ha
          </span>
          <span className="flex-1" />
          <IconButton
            label="Import APIA parcels"
            onClick={() => setImporting(true)}
            path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"
          />
          <IconButton
            label="New field"
            onClick={() => setEditing("new")}
            path="M5 12h14M12 5v14"
          />
        </div>

        <div className="flex flex-none flex-col gap-2 border-b border-line p-3">
          <label className="flex h-8 items-center gap-2 rounded-md border border-line bg-canvas px-2 text-ink-subtle focus-within:border-focus">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              ref={search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search fields"
              placeholder="Search name, code, crop"
              className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            />
            <kbd className="rounded border border-line-strong px-1 font-mono text-[10.5px] leading-4 text-ink-subtle">
              /
            </kbd>
          </label>
          <div className="flex items-center gap-2">
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as FieldStatus | "all")
              }
              aria-label="Status"
              className="h-7 cursor-pointer rounded-md border border-line bg-canvas px-1.5 text-xs text-ink-muted"
            >
              <option value="all">All statuses</option>
              {FIELD_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {STATUS_LABELS[value]}
                </option>
              ))}
            </select>
            {cropFilter !== null && (
              <button
                type="button"
                onClick={() => setCropFilter(null)}
                className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-accent-soft px-2 text-xs font-medium text-accent-soft-ink"
              >
                {groups.find((group) => group.key === cropFilter)?.label}
                <span aria-label="Clear crop filter">×</span>
              </button>
            )}
            <span className="flex-1" />
            <span className="text-xs text-ink-subtle tabular-nums">
              {visible.length} shown
            </span>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {fields.length === 0 ? (
            <EmptyList
              onCreate={() => setEditing("new")}
              onImport={() => setImporting(true)}
            />
          ) : visible.length === 0 ? (
            <p className="p-4 text-[12.5px] text-ink-subtle">
              No fields match the filters.
            </p>
          ) : (
            visibleGroups.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h2 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b border-line-soft bg-head px-4 text-[11.5px] font-medium text-ink-muted">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ background: group.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{group.label}</span>
                  <span className="flex-1" />
                  <span className="tabular-nums">
                    {formatHectares(group.hectares)} ha
                  </span>
                </h2>
                <ul>
                  {group.fields.map((field) => (
                    <li key={field.id}>
                      <button
                        type="button"
                        onClick={() => select(field.id)}
                        aria-current={field.id === selectedId || undefined}
                        className="flex w-full cursor-pointer items-center gap-2.5 border-b border-line-soft px-4 py-2 text-left hover:bg-hover aria-[current]:bg-selected"
                      >
                        <span
                          className="h-6 w-1 flex-none rounded-full"
                          style={{ background: colorOf(field) }}
                          aria-hidden="true"
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-[12.5px] font-medium">
                            {field.name}
                          </span>
                          <span className="truncate text-[11px] text-ink-subtle">
                            {[
                              field.code,
                              field.status === "active"
                                ? null
                                : STATUS_LABELS[field.status],
                            ]
                              .filter(Boolean)
                              .join(" · ") || " "}
                          </span>
                        </span>
                        <span className="text-xs text-ink-muted tabular-nums">
                          {formatHectares(field.area_hectares)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <section aria-label="Map" className="relative min-h-0 flex-1">
          <MapView
            ariaLabel="Farm map"
            layers={layers}
            selectedId={selectedId}
            onSelect={onMapSelect}
          />
          {groups.length > 0 && (
            <div className="pointer-events-auto absolute bottom-9 left-2 z-[1000] w-[220px] rounded-lg border border-[#2B3540] bg-[rgba(23,29,35,0.92)] py-1.5 text-xs text-[#E4E9ED]">
              <div className="flex h-6 items-center px-3 text-[11px] font-medium text-[#8D9AA6]">
                <span className="flex-1">
                  {season ? `Crop · ${season.name}` : "Crop · no season"}
                </span>
                <span>ha</span>
              </div>
              <ul>
                {groups.map((group) => (
                  <li key={group.key}>
                    <button
                      type="button"
                      onClick={() =>
                        setCropFilter((current) =>
                          current === group.key ? null : group.key,
                        )
                      }
                      aria-pressed={cropFilter === group.key}
                      title={
                        cropFilter === group.key
                          ? "Show every crop"
                          : `Show only ${group.label}`
                      }
                      className={`flex h-[26px] w-full cursor-pointer items-center gap-2 px-3 text-left hover:bg-[#2C3742] ${
                        cropFilter !== null && cropFilter !== group.key
                          ? "opacity-45"
                          : ""
                      }`}
                    >
                      <span
                        className="size-2.5 flex-none rounded-sm"
                        style={{ background: group.color }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {group.label}
                      </span>
                      <span className="text-[#B4BEC7] tabular-nums">
                        {formatHectares(group.hectares)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section
          aria-label="Timeline dock"
          className="flex flex-none flex-col border-t border-line bg-raised"
        >
          <div className="flex h-9 flex-none items-center gap-2 px-3">
            <button
              type="button"
              onClick={() => {
                rememberTimelineOpen(!timelineOpen);
                setTimelineOpen(!timelineOpen);
              }}
              aria-expanded={timelineOpen}
              className="flex cursor-pointer items-center gap-1.5 text-[12.5px] font-semibold"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
                className={timelineOpen ? "" : "-rotate-90"}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
              Timeline
            </button>
            <span className="text-xs text-ink-subtle">
              {onlySelected && selected
                ? selected.name
                : `${visible.length === fields.length ? "All fields" : "Shown fields"} · ${visible.length}`}
            </span>
            {selected && (
              <button
                type="button"
                onClick={() => setOnlySelected((only) => !only)}
                aria-pressed={onlySelected}
                className="h-6 cursor-pointer rounded-md border border-line px-2 text-xs text-ink-muted hover:bg-hover aria-pressed:border-accent aria-pressed:text-ink"
              >
                Only {selected.name}
              </button>
            )}
          </div>
          {timelineOpen && (
            <FieldTimeline
              farmId={farm.id}
              fields={timelineFields}
              seasons={seasons}
              key={season?.id ?? "none"}
              season={season}
              version={eventsVersion}
              onOpen={(fieldId, eventId) =>
                select(fieldId, "activities", eventId)
              }
              selectedId={selectedId}
              onSelectField={select}
              className="h-[260px] border-t border-line"
            />
          )}
        </section>
      </main>

      {editing !== null && (editing === "new" || editingField) ? (
        <FieldEditor
          key={editing}
          farmId={farm.id}
          field={editingField}
          neighbours={fields.filter((field) => field.id !== editing)}
          season={season && { id: season.id, name: season.name }}
          onActivitiesChanged={reloadTimeline}
          onSaved={(id) => {
            setEditing(id);
            setSelectedId(id);
          }}
          onClose={() => setEditing(null)}
        />
      ) : selected ? (
        <FieldInspector
          key={`${selected.id}:${inspector.nonce}`}
          farmId={farm.id}
          field={selected}
          color={colorOf(selected)}
          season={season}
          seasons={seasons}
          crops={crops}
          initialTab={inspector.tab}
          openEventId={inspector.eventId}
          onNewActivity={() => select(selected.id, "activities", "new")}
          onEdit={() => setEditing(selected.id)}
          onClose={() => setSelectedId(null)}
          onActivitiesChanged={reloadTimeline}
        />
      ) : (
        <aside
          aria-label="Field inspector"
          className="hidden w-[320px] flex-none flex-col items-center justify-center gap-2 border-l border-line bg-raised p-8 text-center xl:flex"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="text-ink-subtle"
          >
            <path d="M3 7 9 4l12 3v13l-12-3-6 3z" />
            <path d="M9 4v13" />
          </svg>
          <p className="text-[13px] font-medium">No field selected</p>
          <p className="text-[12.5px] text-ink-subtle">
            Click a field on the map, in the list or on the timeline to see its
            details and activities.
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-subtle">
            <kbd className="rounded border border-line-strong px-1 font-mono text-[10.5px] leading-4">
              /
            </kbd>{" "}
            search
          </p>
        </aside>
      )}

      {importing && (
        <ImportDialog
          farmId={farm.id}
          fields={fields}
          seasons={seasons}
          crops={crops}
          onClose={() => setImporting(false)}
          onImported={({ count }) =>
            setToast(
              `Import finished · ${count} ${count === 1 ? "field" : "fields"} added`,
            )
          }
        />
      )}
      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}

function groupByCrop(
  fields: MapField[],
  colorOf: (field: MapField) => string,
): CropGroup[] {
  const groups = new Map<string, CropGroup>();
  for (const field of fields) {
    const key = field.crop_id ? String(field.crop_id) : NO_CROP;
    const group = groups.get(key) ?? {
      key,
      label: field.crop ?? "No crop this season",
      color: field.crop_id ? colorOf(field) : NO_CROP_COLOR,
      fields: [],
      hectares: 0,
    };
    group.fields.push(field);
    group.hectares += Number(field.area_hectares);
    groups.set(key, group);
  }
  // Largest crop first; fields without a crop last.
  return [...groups.values()].sort(
    (a, b) =>
      Number(a.key === NO_CROP) - Number(b.key === NO_CROP) ||
      b.hectares - a.hectares,
  );
}

function total(fields: MapField[]) {
  return fields.reduce((sum, field) => sum + Number(field.area_hectares), 0);
}

function IconButton({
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
      onClick={onClick}
      aria-label={label}
      title={label}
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
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
}

function EmptyList({
  onCreate,
  onImport,
}: {
  onCreate: () => void;
  onImport: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 p-4 text-[12.5px] text-ink-subtle">
      <p>
        No fields yet. Draw your first one, or bring in your APIA parcels from a
        shapefile.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCreate}
          className="h-8 cursor-pointer rounded-md bg-accent px-3 font-semibold text-on-accent hover:bg-accent-hover"
        >
          New field
        </button>
        <button
          type="button"
          onClick={onImport}
          className="h-8 cursor-pointer rounded-md border border-line-strong px-3 font-medium text-ink hover:bg-hover"
        >
          Import APIA
        </button>
      </div>
    </div>
  );
}
