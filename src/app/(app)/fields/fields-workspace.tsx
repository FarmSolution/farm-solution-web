"use client";

import { useCallback, useMemo, useState } from "react";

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

import { FieldTimeline } from "./activities/field-timeline";
import { FieldEditor, type EditorTab } from "./field-editor";
import { ImportDialog } from "./import-dialog";
import { STATUS_BADGES, STATUS_LABELS, type WorkspaceField } from "./types";

type Editing = number | "new" | null;

export function FieldsWorkspace({
  farm,
  seasons,
  crops,
  season,
  fields,
}: {
  farm: Farm;
  seasons: Season[];
  crops: Crop[];
  season: string | null;
  fields: WorkspaceField[];
}) {
  const [view, setView] = useState<"table" | "split" | "timeline">("table");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<FieldStatus | "all">("all");
  const [editing, setEditing] = useState<Editing>(null);
  // What the editor opens on: the timeline opens a field on the activity that was clicked.
  const [opening, setOpening] = useState<{
    tab: EditorTab;
    eventId: number | null;
  }>({ tab: "details", eventId: null });
  const [eventsVersion, setEventsVersion] = useState(0);
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return fields.filter(
      (field) =>
        (status === "all" || field.status === status) &&
        (!needle ||
          [
            field.name,
            field.code,
            field.crop,
            ...Object.values(field.metadata ?? {}).map(String),
          ].some((value) => value?.toLowerCase().includes(needle))),
    );
  }, [fields, query, status]);

  const totalArea = (list: WorkspaceField[]) =>
    list.reduce((sum, field) => sum + Number(field.area_hectares), 0);
  const count = (s: FieldStatus) =>
    fields.filter((field) => field.status === s).length;
  const editingField =
    typeof editing === "number"
      ? (fields.find((field) => field.id === editing) ?? null)
      : null;
  const activeSeason = seasons.find((s) => s.status === "active") ?? null;
  const edit = useCallback(
    (
      next: Editing,
      tab: EditorTab = "details",
      eventId: number | null = null,
    ) => {
      setEditing(next);
      setOpening({ tab, eventId });
    },
    [],
  );
  const select = useCallback((id: FeatureId) => edit(Number(id)), [edit]);
  const reloadTimeline = useCallback(
    () => setEventsVersion((version) => version + 1),
    [],
  );
  const dismissToast = useCallback(() => setToast(null), []);
  const mapLayers: MapLayer[] = useMemo(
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
          color: field.color,
        })),
      },
    ],
    [visible],
  );

  return (
    <div className="flex min-w-0 flex-1">
      {/* Children must not shrink: a long table should scroll this column, not squash the tiles above it. */}
      <main className="flex min-w-0 flex-1 flex-col gap-4 overflow-auto px-6 pt-5 pb-6 *:shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
            Fields
          </h1>
          <Segmented
            label="Layout"
            value={view}
            onChange={setView}
            options={[
              { value: "table", label: "Table" },
              { value: "split", label: "Table + map" },
              { value: "timeline", label: "Timeline" },
            ]}
          />
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => setImporting(true)}
            className="flex h-[30px] cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-raised px-3 text-[12.5px] font-medium hover:bg-hover"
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
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
            </svg>
            Import APIA
          </button>
          <button
            type="button"
            onClick={() => edit("new")}
            className="flex h-[30px] cursor-pointer items-center gap-1.5 rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover"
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
            New field
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
          <Stat
            label="Measured area"
            value={formatHectares(totalArea(fields))}
            unit="ha"
          />
          <Stat label="Fields" value={String(fields.length)} />
          <Stat label="Active" value={String(count("active"))} unit="fields" />
          <Stat
            label="Fallow or retired"
            value={String(count("fallow") + count("retired"))}
            unit="fields"
          />
        </dl>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex h-7 w-60 items-center gap-2 rounded-md border border-line bg-raised px-2 text-ink-subtle focus-within:border-focus">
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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Filter fields"
              placeholder="Filter by name, code, crop or metadata"
              className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            />
          </label>
          <span className="flex-1" />
          <span className="text-xs text-ink-subtle">Status</span>
          <Segmented
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All" },
              ...FIELD_STATUSES.map((value) => ({
                value,
                label: STATUS_LABELS[value],
              })),
            ]}
          />
        </div>

        {view === "timeline" ? (
          <FieldTimeline
            farmId={farm.id}
            fields={visible}
            seasons={seasons}
            activeSeason={activeSeason}
            version={eventsVersion}
            onOpen={(fieldId, eventId) => edit(fieldId, "activities", eventId)}
          />
        ) : (
          <div
            className={
              view === "split"
                ? "grid min-h-[480px] flex-1 gap-4 xl:grid-cols-2"
                : "contents"
            }
          >
            <FieldsTable
              fields={visible}
              season={season}
              total={totalArea(visible)}
              empty={fields.length === 0}
              selectedId={typeof editing === "number" ? editing : null}
              onSelect={select}
              onCreate={() => edit("new")}
              onImport={() => setImporting(true)}
            />
            {view === "split" && (
              <div className="min-h-[420px] overflow-hidden rounded-lg border border-line">
                <MapView
                  ariaLabel="Fields map"
                  layers={mapLayers}
                  selectedId={typeof editing === "number" ? editing : null}
                  onSelect={select}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {editing !== null && (editing === "new" || editingField) && (
        <FieldEditor
          key={`${editing}:${opening.eventId ?? ""}`}
          farmId={farm.id}
          field={editingField}
          neighbours={fields.filter((field) => field.id !== editing)}
          season={
            activeSeason && { id: activeSeason.id, name: activeSeason.name }
          }
          initialTab={opening.tab}
          openEventId={opening.eventId}
          onActivitiesChanged={reloadTimeline}
          onSaved={(id) => setEditing(id)}
          onClose={() => edit(null)}
        />
      )}

      {importing && (
        <ImportDialog
          farmId={farm.id}
          fields={fields}
          seasons={seasons}
          crops={crops}
          onClose={() => setImporting(false)}
          onImported={({ count, crops: summary }) => {
            setEditing(null);
            const parts = [
              `Import finished · ${count} ${count === 1 ? "field" : "fields"} added`,
            ];
            if (summary.assigned > 0)
              parts.push(`${summary.assigned} with a crop`);
            if (summary.created.length > 0)
              parts.push(
                `${summary.created.length} new ${summary.created.length === 1 ? "crop" : "crops"}`,
              );
            if (summary.unmatched.length > 0)
              parts.push(`unknown crop codes: ${summary.unmatched.join(", ")}`);
            setToast(parts.join(" · "));
          }}
        />
      )}
      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}

function FieldsTable({
  fields,
  season,
  total,
  empty,
  selectedId,
  onSelect,
  onCreate,
  onImport,
}: {
  fields: WorkspaceField[];
  season: string | null;
  total: number;
  empty: boolean;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onCreate: () => void;
  onImport: () => void;
}) {
  if (empty) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-line bg-raised px-6 py-14 text-center">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-ink-subtle"
          aria-hidden="true"
        >
          <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />
        </svg>
        <p className="font-semibold">No fields on this farm yet</p>
        <p className="max-w-[280px] text-[12.5px] text-ink-subtle">
          Import your APIA parcels to get boundaries and declared areas, or draw
          a field on the map.
        </p>
        <div className="mt-1 flex gap-2">
          <button
            type="button"
            onClick={onImport}
            className="h-7 cursor-pointer rounded-md bg-accent px-2.5 text-xs font-semibold text-on-accent hover:bg-accent-hover"
          >
            Import APIA parcels
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="h-7 cursor-pointer rounded-md border border-line-strong px-2.5 text-xs hover:bg-hover"
          >
            Draw field
          </button>
        </div>
      </div>
    );
  }

  const cell = "h-[34px] border-b border-line-soft px-2.5 whitespace-nowrap";

  return (
    <div className="shrink-0 overflow-x-auto">
      <table className="w-full min-w-[720px] border-separate border-spacing-0 overflow-clip rounded-lg border border-line bg-raised text-[12.5px]">
        <thead>
          <tr className="[&>th]:h-8 [&>th]:border-b [&>th]:border-line [&>th]:bg-head [&>th]:px-2.5 [&>th]:text-left [&>th]:text-[11.5px] [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-ink-subtle">
            <th scope="col" className="w-[28%]">
              Field
            </th>
            <th scope="col" className="w-[14%]">
              Code
            </th>
            <th scope="col" className="w-[18%]">
              Crop
            </th>
            <th scope="col" className="w-[12%] !text-right">
              Measured (ha)
            </th>
            <th scope="col" className="w-[12%]">
              Status
            </th>
            <th scope="col" className="w-[16%]">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {fields.length === 0 && (
            <tr>
              <td colSpan={6} className="h-16 text-center text-ink-subtle">
                No fields match these filters.
              </td>
            </tr>
          )}
          {fields.map((field) => {
            const selected = field.id === selectedId;
            return (
              <tr
                key={field.id}
                onClick={() => onSelect(field.id)}
                className={`cursor-pointer ${selected ? "[&>td]:bg-selected" : "hover:[&>td]:bg-hover"} [&:last-child>td]:border-b-0`}
              >
                <td className={`${cell} font-medium`}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(field.id);
                    }}
                    aria-current={selected || undefined}
                    className="flex cursor-pointer items-center gap-2 text-left"
                  >
                    <span
                      className="size-2 flex-none rounded-sm border border-line"
                      style={{ background: field.color ?? "transparent" }}
                    />
                    {field.name}
                  </button>
                </td>
                <td
                  className={`${cell} font-mono text-[11.5px] text-ink-muted`}
                >
                  {field.code ?? "—"}
                </td>
                <td className={`${cell} text-ink-muted`}>
                  {field.crop ?? (
                    <span
                      className="text-ink-subtle italic"
                      title={
                        season
                          ? `No crop is planned on this field for season ${season}.`
                          : "Crops are tracked per season. Add an active season to see them here."
                      }
                    >
                      {season ? "No crop planned" : "No active season"}
                    </span>
                  )}
                </td>
                <td className={`${cell} text-right tabular-nums`}>
                  {formatHectares(field.area_hectares)}
                </td>
                <td className={cell}>
                  <span
                    className={`inline-flex h-5 items-center rounded px-1.5 text-[11.5px] font-medium ${STATUS_BADGES[field.status]}`}
                  >
                    {STATUS_LABELS[field.status]}
                  </span>
                </td>
                <td className={`${cell} text-ink-muted`}>
                  {formatDate(field.updated_at)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="[&>td]:h-[34px] [&>td]:border-t [&>td]:border-line [&>td]:bg-head [&>td]:px-2.5 [&>td]:font-semibold">
            <td>
              {fields.length} {fields.length === 1 ? "field" : "fields"}
            </td>
            <td />
            <td />
            <td className="text-right tabular-nums">{formatHectares(total)}</td>
            <td />
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div className="bg-raised px-3.5 py-2.5">
      <dt className="text-[11.5px] text-ink-subtle">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums">
        {value}{" "}
        {unit && (
          <span className="text-xs font-normal text-ink-subtle">{unit}</span>
        )}
      </dd>
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex gap-0.5 rounded-md bg-track p-0.5 text-xs"
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option.value)}
            className={`h-6 cursor-pointer rounded px-2.5 ${checked ? "bg-raised font-medium shadow-[0_1px_2px_rgba(26,32,38,0.12)]" : "text-ink-muted hover:text-ink"}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
