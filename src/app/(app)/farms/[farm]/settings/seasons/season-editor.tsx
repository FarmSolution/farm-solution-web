"use client";

import { useId, useMemo, useState, useTransition, type ReactNode } from "react";

import { deleteSeason, saveSeason, type SeasonInput } from "@/actions/seasons";
import { formatHectares } from "@/features/gis";
import {
  SEASON_STATUSES,
  type FieldErrors,
  type Season,
  type SeasonUsage,
} from "@/lib/api";
import { formatSeasonDates } from "@/lib/season-defaults";

import { SEASON_STATUS_BADGES, SEASON_STATUS_LABELS } from "./season-labels";

export type SeasonDraft = Omit<SeasonInput, "notes"> & { notes: string };

export function SeasonEditor({
  farmId,
  season,
  suggestion,
  active,
  usage,
  onSaved,
  onDeleted,
  onCancel,
}: {
  farmId: number;
  season: Season | null;
  /** Prefill for a new season. */
  suggestion: SeasonDraft | null;
  /** The farm's active season, which activating this one would close. */
  active: Season | null;
  usage: SeasonUsage | null;
  onSaved: (season: Season, created: boolean) => void;
  onDeleted: (season: Season) => void;
  onCancel: () => void;
}) {
  // Follows the saved season, so a save or a refresh leaves nothing to discard.
  const initial = useMemo<SeasonDraft>(
    () =>
      season
        ? {
            name: season.name,
            starts_on: season.starts_on,
            ends_on: season.ends_on,
            status: season.status,
            notes: season.notes ?? "",
          }
        : (suggestion ?? {
            name: "",
            starts_on: "",
            ends_on: "",
            status: "planned",
            notes: "",
          }),
    [season, suggestion],
  );
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const set = <K extends keyof SeasonDraft>(key: K, value: SeasonDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const closes =
    draft.status === "active" && active && active.id !== season?.id
      ? active
      : null;

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await saveSeason(farmId, season?.id ?? null, {
        ...draft,
        notes: draft.notes.trim() || null,
      });
      if (result.ok) {
        setErrors({});
        onSaved(result.season, !season);
      } else {
        setErrors(result.errors ?? {});
        setMessage(
          result.errors
            ? null
            : (result.message ?? "The season couldn't be saved. Try again."),
        );
      }
    });

  const remove = () =>
    season &&
    startTransition(async () => {
      const result = await deleteSeason(farmId, season.id);
      if (result && !result.ok)
        setMessage(
          result.message ?? "The season couldn't be deleted. Try again.",
        );
      else onDeleted(season);
    });

  return (
    <aside
      aria-label="Edit season"
      className="flex w-[380px] flex-none flex-col border-l border-line bg-raised"
    >
      <div className="flex items-start gap-2.5 border-b border-line py-3.5 pr-3.5 pl-[18px]">
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] text-ink-subtle">
            {season ? formatSeasonDates(season) : "New season"}
          </p>
          <h2 className="mt-px truncate text-[17px] leading-[22px] font-semibold">
            {draft.name.trim() || "Untitled season"}
          </h2>
        </div>
        {season && (
          <span
            className={`inline-flex h-[22px] items-center rounded px-2 text-[11.5px] font-medium ${SEASON_STATUS_BADGES[season.status]}`}
          >
            {SEASON_STATUS_LABELS[season.status]}
          </span>
        )}
      </div>

      <form
        id="season-form"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-[18px] py-4"
      >
        <section className="flex flex-col gap-3">
          <Field label="Name" error={errors.name?.[0]}>
            {(id) => (
              <input
                id={id}
                value={draft.name}
                onChange={(event) => set("name", event.target.value)}
                placeholder="e.g. 2026/27"
                autoFocus={!season}
                aria-invalid={Boolean(errors.name) || undefined}
                className={`${INPUT} ${errors.name ? "border-danger" : ""}`}
              />
            )}
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Starts" error={errors.starts_on?.[0]}>
              {(id) => (
                <input
                  id={id}
                  type="date"
                  value={draft.starts_on}
                  onChange={(event) => set("starts_on", event.target.value)}
                  className={`${INPUT} scheme-dark`}
                />
              )}
            </Field>
            <Field label="Ends" error={errors.ends_on?.[0]}>
              {(id) => (
                <input
                  id={id}
                  type="date"
                  value={draft.ends_on}
                  min={draft.starts_on || undefined}
                  onChange={(event) => set("ends_on", event.target.value)}
                  className={`${INPUT} scheme-dark`}
                />
              )}
            </Field>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <span className={LABEL} id="season-status-label">
            Status
          </span>
          <div
            role="radiogroup"
            aria-labelledby="season-status-label"
            className="flex gap-0.5 rounded-md border border-line bg-sunken p-0.5"
          >
            {SEASON_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                role="radio"
                aria-checked={draft.status === status}
                onClick={() => set("status", status)}
                className={`h-7 flex-1 cursor-pointer rounded text-xs font-medium ${
                  draft.status === status
                    ? "bg-track text-ink"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {SEASON_STATUS_LABELS[status]}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-subtle">
            {closes ? (
              <span className="text-warning">
                {closes.name} is active now. Saving makes this the active season
                and closes {closes.name}.
              </span>
            ) : draft.status === "active" ? (
              "The fields table, crop usage and imports work in this season."
            ) : draft.status === "planned" ? (
              "Plan crops ahead; activate the season when it starts."
            ) : (
              "Closed seasons keep their crops and yields for history and reports."
            )}
          </p>
        </section>

        <Field label="Notes">
          {(id) => (
            <textarea
              id={id}
              value={draft.notes}
              onChange={(event) => set("notes", event.target.value)}
              rows={3}
              className="w-full resize-y rounded-md border border-line-strong bg-sunken px-2.5 py-2 text-[13px] text-ink focus:border-focus focus:outline-none"
            />
          )}
        </Field>

        {season && (
          <section className="flex flex-col gap-2 rounded-lg border border-line bg-sunken p-3">
            <span className={LABEL}>Planned in this season</span>
            <span className="text-[12.5px] tabular-nums">
              {usage?.fields
                ? `${usage.fields} ${usage.fields === 1 ? "field" : "fields"} · ${formatHectares(usage.hectares)} ha · ${usage.crops} ${usage.crops === 1 ? "crop" : "crops"}`
                : "No crops planned on any field yet"}
            </span>
          </section>
        )}
      </form>

      <div className="flex flex-none flex-col gap-2 border-t border-line px-[18px] py-3">
        {message && (
          <p role="alert" className="text-[12.5px] text-danger-ink">
            {message}
          </p>
        )}
        {confirming && season ? (
          <div className="flex flex-col gap-2 rounded-md border border-danger-line bg-danger-bg p-2.5 text-[12.5px] text-danger-ink">
            <p>
              Delete {season.name}?{" "}
              {usage?.fields
                ? `The crops planned on ${usage.fields} ${usage.fields === 1 ? "field" : "fields"} in it are deleted too.`
                : "Nothing is planned in it."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium text-ink-muted hover:bg-track"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={pending}
                className="h-7 cursor-pointer rounded-md bg-danger px-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {pending ? "Deleting…" : "Delete season"}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {season && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={pending}
                className="h-8 cursor-pointer rounded-md border border-line-strong px-3 text-[12.5px] font-medium text-danger-ink hover:bg-track"
              >
                Delete
              </button>
            )}
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => (season ? setDraft(initial) : onCancel())}
              disabled={pending || (Boolean(season) && !dirty)}
              className="h-8 cursor-pointer rounded-md px-3 text-[12.5px] font-medium text-ink-muted hover:bg-track disabled:cursor-not-allowed disabled:text-disabled-ink disabled:hover:bg-transparent"
            >
              {season ? "Discard" : "Cancel"}
            </button>
            <button
              type="submit"
              form="season-form"
              disabled={pending || (Boolean(season) && !dirty)}
              className="h-8 cursor-pointer rounded-md bg-accent px-3.5 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Saving…" : season ? "Save" : "Add season"}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {children(id)}
      {error && <p className="text-xs text-danger-ink">{error}</p>}
    </div>
  );
}

const LABEL = "text-xs font-medium text-ink-muted";
const INPUT =
  "h-8 w-full min-w-0 rounded-md border border-line-strong bg-sunken px-2.5 text-[13px] text-ink focus:border-focus focus:outline-none";
