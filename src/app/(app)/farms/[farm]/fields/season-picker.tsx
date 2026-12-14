"use client";

import { useState, useTransition } from "react";

import { saveSeason } from "@/actions/seasons";
import type { FieldErrors, Season } from "@/lib/api";
import { suggestSeason } from "@/lib/season-defaults";

type Draft = {
  name: string;
  starts_on: string;
  ends_on: string;
  active: boolean;
};

const NEW = "new";

/** Picks the season imported crops are planned in, or adds one without leaving the import. */
export function SeasonPicker({
  farmId,
  seasons: listed,
  value,
  onChange,
}: {
  farmId: number;
  seasons: Season[];
  value: number | null;
  onChange: (id: number | null) => void;
}) {
  // Seasons added here, until the refreshed page lists them.
  const [added, setAdded] = useState<Season[]>([]);
  const seasons = [
    ...listed,
    ...added.filter(
      (season) => !listed.some((existing) => existing.id === season.id),
    ),
  ];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  const startAdding = () => {
    const suggestion = suggestSeason(seasons);
    setDraft({ ...suggestion, active: suggestion.status === "active" });
    setErrors({});
  };

  const create = () =>
    draft &&
    startTransition(async () => {
      const result = await saveSeason(farmId, null, {
        name: draft.name,
        starts_on: draft.starts_on,
        ends_on: draft.ends_on,
        status: draft.active ? "active" : "planned",
        notes: null,
      });
      if (!result.ok)
        return setErrors(
          result.errors ?? {
            name: [result.message ?? "The season couldn't be added."],
          },
        );
      setAdded((current) => [...current, result.season]);
      setDraft(null);
      onChange(result.season.id);
    });

  const set = <K extends keyof Draft>(key: K, next: Draft[K]) =>
    setDraft((current) => current && { ...current, [key]: next });
  const input =
    "h-8 w-full min-w-0 rounded-md border border-line bg-raised px-2 text-[12.5px] focus:border-focus focus:outline-none";
  const error =
    errors.name?.[0] ?? errors.starts_on?.[0] ?? errors.ends_on?.[0];

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor="import-season"
        className="text-[12.5px] font-medium text-ink-muted"
      >
        Season
      </label>
      {!draft && seasons.length > 0 && (
        <select
          id="import-season"
          value={value ?? ""}
          onChange={(event) =>
            event.target.value === NEW
              ? startAdding()
              : onChange(Number(event.target.value))
          }
          className={input}
        >
          {seasons.map((season) => (
            <option key={season.id} value={season.id}>
              {season.name}
              {season.status === "active"
                ? " (active)"
                : season.status === "closed"
                  ? " (closed)"
                  : ""}
            </option>
          ))}
          <option value={NEW}>New season…</option>
        </select>
      )}
      {!draft && seasons.length === 0 && (
        <div className="flex items-center gap-2 rounded-md border border-dashed border-line-strong px-2.5 py-2 text-xs text-ink-subtle">
          <span className="flex-1">
            This farm has no seasons, so crops can&apos;t be planned yet.
          </span>
          <button
            id="import-season"
            type="button"
            onClick={startAdding}
            className="h-7 flex-none cursor-pointer rounded-md bg-accent px-2.5 font-semibold text-on-accent hover:bg-accent-hover"
          >
            Add season
          </button>
        </div>
      )}
      {draft && (
        <div className="flex flex-col gap-2 rounded-md border border-line bg-head p-2.5">
          <input
            id="import-season"
            aria-label="Season name"
            value={draft.name}
            onChange={(event) => set("name", event.target.value)}
            placeholder="e.g. 2026/27"
            className={input}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="Season starts"
              value={draft.starts_on}
              onChange={(event) => set("starts_on", event.target.value)}
              className={input}
            />
            <input
              type="date"
              aria-label="Season ends"
              value={draft.ends_on}
              min={draft.starts_on || undefined}
              onChange={(event) => set("ends_on", event.target.value)}
              className={input}
            />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(event) => set("active", event.target.checked)}
              className="accent-[var(--color-accent)]"
            />
            Make it the active season
            {draft.active &&
              seasons.some((season) => season.status === "active") && (
                <span className="text-ink-subtle">
                  (closes the current one)
                </span>
              )}
          </label>
          {error && (
            <p role="alert" className="text-xs text-danger-ink">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDraft(null)}
              disabled={pending}
              className="h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium text-ink-muted hover:bg-neutral-soft"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={create}
              disabled={pending}
              className="h-7 cursor-pointer rounded-md bg-accent px-2.5 text-xs font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-50"
            >
              {pending ? "Adding…" : "Add season"}
            </button>
          </div>
        </div>
      )}
      <span className="text-xs text-ink-subtle">
        Matched crops are planned on the new fields in this season.
      </span>
    </div>
  );
}
