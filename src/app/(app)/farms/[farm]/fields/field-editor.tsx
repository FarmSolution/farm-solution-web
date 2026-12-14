"use client";

import { useEffect, useMemo, useState, useTransition } from "react";

import { deleteField, saveField, type FieldInput } from "@/actions/fields";
import {
  approximateHectares,
  formatHectares,
  MapView,
  useDraftGeometry,
  type MapLayer,
} from "@/features/gis";
import { FIELD_STATUSES, type FieldErrors } from "@/lib/api";

import { FieldActivities } from "./activities/field-activities";
import {
  fromRows,
  MetadataEditor,
  toRows,
  type MetadataRow,
} from "./metadata-editor";
import { FIELD_COLORS, STATUS_LABELS, type WorkspaceField } from "./types";

const inputClass =
  "h-9 w-full rounded-md border bg-raised px-3 text-[13px] text-ink focus:border-focus focus:ring-3 focus:ring-focus/20 focus:outline-none";

export type EditorTab = "details" | "activities";

export function FieldEditor({
  farmId,
  field,
  neighbours,
  season,
  initialTab = "details",
  openEventId,
  onActivitiesChanged,
  onSaved,
  onClose,
}: {
  farmId: number;
  field: WorkspaceField | null;
  neighbours: WorkspaceField[];
  season: { id: number; name: string } | null;
  initialTab?: EditorTab;
  openEventId?: number | "new" | null;
  onActivitiesChanged?: () => void;
  onSaved: (id: number) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<EditorTab>(field ? initialTab : "details");
  const [activityCount, setActivityCount] = useState<number | null>(null);
  const [metadata, setMetadata] = useState<MetadataRow[]>(() =>
    toRows(field?.metadata),
  );
  const [draft, setDraft] = useState<Omit<FieldInput, "boundary" | "metadata">>(
    () => ({
      name: field?.name ?? "",
      code: field?.code ?? null,
      notes: field?.notes ?? null,
      status: field?.status ?? "active",
      color: field?.color ?? null,
    }),
  );
  const boundary = useDraftGeometry(field?.boundary ?? null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const update = <K extends keyof typeof draft>(
    key: K,
    value: (typeof draft)[K],
  ) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setNotice(null);
  };

  const layers: MapLayer[] = useMemo(
    () => [
      {
        id: "neighbours",
        label: "Other fields",
        tone: "context",
        features: neighbours.map((n) => ({
          id: n.id,
          geometry: n.boundary,
          label: n.name,
        })),
      },
    ],
    [neighbours],
  );

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await saveField(farmId, field?.id ?? null, {
        ...draft,
        boundary: boundary.geometry,
        metadata: fromRows(metadata),
        code: draft.code?.trim() || null,
        notes: draft.notes?.trim() || null,
      });
      if (!result.ok) {
        setErrors(result.errors ?? {});
        setMessage(result.message ?? null);
        return;
      }
      setErrors({});
      boundary.reset(result.field.boundary);
      setNotice(field ? "Changes saved." : "Field created.");
      if (!field) onSaved(result.field.id);
    });

  const destroy = () =>
    startTransition(async () => {
      const result = await deleteField(farmId, field!.id);
      if (result && !result.ok) {
        setMessage(result.message ?? "The field couldn't be deleted.");
        setConfirmingDelete(false);
        return;
      }
      onClose();
    });

  const area = boundary.geometry
    ? boundary.dirty || !field
      ? `≈ ${formatHectares(approximateHectares(boundary.geometry))} ha · measured exactly on save`
      : `${formatHectares(field.area_hectares)} ha measured`
    : "No boundary yet. Draw one with the polygon (P) or rectangle (R) tool.";
  const error = (key: string) => errors[key]?.[0];

  return (
    <aside
      aria-label={field ? `Edit ${field.name}` : "New field"}
      className="fixed inset-0 z-[1100] flex flex-col border-l border-line bg-raised shadow-[-8px_0_24px_rgba(26,32,38,0.08)] sm:static sm:z-auto sm:w-[520px] sm:flex-none"
    >
      <div className="flex h-12 flex-none items-center gap-2 border-b border-line px-4">
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">
          {field ? field.name : "New field"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close editor"
          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-ink-subtle hover:bg-neutral-soft hover:text-ink"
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

      {field && (
        <div
          role="tablist"
          aria-label="Field sections"
          className="flex flex-none gap-4 border-b border-line px-4"
        >
          {(
            [
              ["details", "Details", null],
              ["activities", "Activities", activityCount],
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
      )}

      {field && (
        // Kept mounted, so switching tabs keeps unsaved details and the loaded activities.
        <div
          role="tabpanel"
          hidden={tab !== "activities"}
          className="flex min-h-0 flex-1 flex-col [&[hidden]]:hidden"
        >
          <FieldActivities
            farmId={farmId}
            fieldId={field.id}
            fieldHectares={Number(field.area_hectares)}
            season={season}
            openEventId={openEventId}
            onCountChange={setActivityCount}
            onChanged={onActivitiesChanged}
          />
        </div>
      )}

      <form
        hidden={tab !== "details"}
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="flex min-h-0 flex-1 flex-col [&[hidden]]:hidden"
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-medium text-ink-muted">
              Boundary
            </span>
            <div
              className={`h-[360px] overflow-hidden rounded-md border ${error("boundary") ? "border-danger" : "border-line"}`}
            >
              <MapView
                ariaLabel="Boundary editor map"
                layers={layers}
                draft={boundary.binding}
              />
            </div>
            <span
              className={`text-xs ${error("boundary") ? "text-danger-ink" : "text-ink-subtle"}`}
            >
              {error("boundary") ?? area}
            </span>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-medium text-ink-muted">
              Name
            </span>
            <input
              value={draft.name}
              onChange={(e) => update("name", e.target.value)}
              required
              maxLength={255}
              aria-invalid={Boolean(error("name")) || undefined}
              className={`${inputClass} ${error("name") ? "border-danger" : "border-line"}`}
            />
            {error("name") && (
              <span className="text-xs text-danger-ink">{error("name")}</span>
            )}
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-medium text-ink-muted">
                Code
              </span>
              <input
                value={draft.code ?? ""}
                onChange={(e) => update("code", e.target.value)}
                maxLength={255}
                placeholder="BF 422 · 7/2"
                aria-invalid={Boolean(error("code")) || undefined}
                className={`${inputClass} font-mono ${error("code") ? "border-danger" : "border-line"}`}
              />
              {error("code") && (
                <span className="text-xs text-danger-ink">{error("code")}</span>
              )}
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-medium text-ink-muted">
                Status
              </span>
              <select
                value={draft.status}
                onChange={(e) =>
                  update("status", e.target.value as FieldInput["status"])
                }
                className={`${inputClass} border-line`}
              >
                {FIELD_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-[12.5px] font-medium text-ink-muted">
              Map color
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {[null, ...FIELD_COLORS].map((color) => {
                const checked =
                  draft.color?.toLowerCase() === color?.toLowerCase() ||
                  (!draft.color && !color);
                return (
                  <label
                    key={color ?? "none"}
                    title={color ?? "No color"}
                    className={`flex size-7 cursor-pointer items-center justify-center rounded-md border ${checked ? "border-ink ring-2 ring-focus/30" : "border-line"} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus`}
                  >
                    <input
                      type="radio"
                      name="color"
                      checked={checked}
                      onChange={() => update("color", color)}
                      aria-label={color ?? "No color"}
                      className="sr-only"
                    />
                    {color ? (
                      <span
                        className="size-4 rounded-sm"
                        style={{ background: color }}
                      />
                    ) : (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="text-ink-subtle"
                        aria-hidden="true"
                      >
                        <path d="M5 19 19 5" />
                      </svg>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-medium text-ink-muted">
              Notes
            </span>
            <textarea
              value={draft.notes ?? ""}
              onChange={(e) => update("notes", e.target.value)}
              rows={3}
              className="w-full rounded-md border border-line bg-raised px-3 py-2 text-[13px] focus:border-focus focus:ring-3 focus:ring-focus/20 focus:outline-none"
            />
          </label>

          <MetadataEditor
            rows={metadata}
            error={error("metadata")}
            onChange={(rows) => {
              setMetadata(rows);
              setNotice(null);
            }}
          />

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
          {field &&
            (confirmingDelete ? (
              <>
                <span className="text-[12.5px] text-danger-ink">
                  Delete this field?
                </span>
                <button
                  type="button"
                  onClick={destroy}
                  disabled={pending}
                  className="h-8 cursor-pointer rounded-md bg-danger px-3 text-[12.5px] font-semibold text-white disabled:opacity-60"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="h-8 cursor-pointer rounded-md px-2 text-[12.5px] text-ink-muted hover:bg-neutral-soft"
                >
                  Keep
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="h-8 cursor-pointer rounded-md px-2 text-[12.5px] font-medium text-danger-ink hover:bg-danger-bg"
              >
                Delete
              </button>
            ))}
          <span
            className="flex-1 text-right text-[12.5px] text-accent"
            role="status"
          >
            {notice}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-8 cursor-pointer rounded-md border border-line-strong bg-raised px-3 text-[12.5px] font-medium hover:bg-hover"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={pending}
            className="h-8 cursor-pointer rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-60"
          >
            {pending ? "Saving…" : field ? "Save changes" : "Create field"}
          </button>
        </div>
      </form>
    </aside>
  );
}
