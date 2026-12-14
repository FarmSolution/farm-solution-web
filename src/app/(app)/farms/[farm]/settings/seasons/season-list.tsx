"use client";

import { useCallback, useMemo, useState } from "react";

import { Toast } from "@/components/app/toast";
import { formatHectares } from "@/features/gis";
import type { Season, SeasonUsage } from "@/lib/api";
import { formatSeasonDates, suggestSeason } from "@/lib/season-defaults";

import { SeasonEditor, type SeasonDraft } from "./season-editor";
import { SEASON_STATUS_BADGES, SEASON_STATUS_LABELS } from "./season-labels";

type Selection =
  { kind: "existing"; id: number } | { kind: "new"; draft: SeasonDraft } | null;

export function SeasonList({
  farmId,
  seasons,
  usage,
}: {
  farmId: number;
  seasons: Season[];
  usage: SeasonUsage[];
}) {
  const [selection, setSelection] = useState<Selection>(() => {
    const first =
      seasons.find((season) => season.status === "active") ?? seasons[0];
    return first ? { kind: "existing", id: first.id } : null;
  });
  // A season just saved, until the refreshed list includes it.
  const [saved, setSaved] = useState<Season | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const usageById = useMemo(
    () => new Map(usage.map((row) => [row.season_id, row])),
    [usage],
  );
  const active = seasons.find((season) => season.status === "active") ?? null;
  const selectedId = selection?.kind === "existing" ? selection.id : null;
  const selected =
    selectedId === null
      ? null
      : (seasons.find((season) => season.id === selectedId) ??
        (saved?.id === selectedId ? saved : null));

  const addSeason = () => {
    const suggestion = suggestSeason(seasons);
    setSelection({ kind: "new", draft: { ...suggestion, notes: "" } });
  };

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-5 pt-[18px] pb-3">
          <div className="min-w-[240px] flex-1">
            <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
              Seasons
            </h1>
            <p className="mt-0.5 text-[12.5px] text-ink-subtle">
              Crops are planned on fields per season. The active season is the
              one the fields table, crop usage and shapefile imports work in;
              activating another closes it.
            </p>
          </div>
          <button
            type="button"
            onClick={addSeason}
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover"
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
            Add season
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {seasons.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <p className="font-semibold">No seasons yet</p>
              <p className="max-w-[340px] text-[12.5px] text-ink-subtle">
                Add the season you are working in to plan crops on your fields
                and match crops when importing APIA parcels.
              </p>
              <button
                type="button"
                onClick={addSeason}
                className="mt-1 h-7 cursor-pointer rounded-md bg-accent px-2.5 text-xs font-semibold text-on-accent hover:bg-accent-hover"
              >
                Add season
              </button>
            </div>
          ) : (
            <table className="w-full min-w-[640px] border-separate border-spacing-0 text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="[&>th]:h-8 [&>th]:border-b [&>th]:border-line [&>th]:bg-sunken [&>th]:px-2.5 [&>th]:text-left [&>th]:text-[11.5px] [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-ink-subtle">
                  <th scope="col" className="w-[22%]">
                    Season
                  </th>
                  <th scope="col" className="w-[30%]">
                    Dates
                  </th>
                  <th scope="col" className="w-[26%] !text-right">
                    Planned
                  </th>
                  <th scope="col" className="w-[10%] !text-right">
                    Crops
                  </th>
                  <th scope="col" className="w-[12%]">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {seasons.map((season) => {
                  const current = season.id === selectedId;
                  const used = usageById.get(season.id);
                  const cell =
                    "h-10 border-b border-line-soft px-2.5 whitespace-nowrap";
                  return (
                    <tr
                      key={season.id}
                      onClick={() =>
                        setSelection({ kind: "existing", id: season.id })
                      }
                      className={`cursor-pointer ${current ? "[&>td]:bg-track [&>td:first-child]:shadow-[inset_2px_0_0_var(--color-accent)]" : "hover:[&>td]:bg-selected"}`}
                    >
                      <td className={cell}>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelection({ kind: "existing", id: season.id });
                          }}
                          aria-current={current || undefined}
                          className={`cursor-pointer text-left font-medium ${season.status === "closed" ? "text-ink-subtle" : ""}`}
                        >
                          {season.name}
                        </button>
                      </td>
                      <td className={`${cell} text-ink-muted tabular-nums`}>
                        {formatSeasonDates(season)}
                      </td>
                      <td className={`${cell} text-right tabular-nums`}>
                        {used?.fields ? (
                          `${used.fields} ${used.fields === 1 ? "field" : "fields"} · ${formatHectares(used.hectares)} ha`
                        ) : (
                          <span className="text-ink-subtle">
                            Nothing planned
                          </span>
                        )}
                      </td>
                      <td
                        className={`${cell} text-right text-ink-muted tabular-nums`}
                      >
                        {used?.crops || "—"}
                      </td>
                      <td className={cell}>
                        <span
                          className={`inline-flex h-5 items-center rounded px-[7px] text-[11.5px] font-medium ${SEASON_STATUS_BADGES[season.status]}`}
                        >
                          {SEASON_STATUS_LABELS[season.status]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {selection?.kind === "new" || selected ? (
        <SeasonEditor
          key={selection?.kind === "new" ? "new" : selectedId}
          farmId={farmId}
          season={selected}
          suggestion={selection?.kind === "new" ? selection.draft : null}
          active={active}
          usage={selected ? (usageById.get(selected.id) ?? null) : null}
          onSaved={(season, created) => {
            setSaved(season);
            setSelection({ kind: "existing", id: season.id });
            setToast(`${season.name} ${created ? "added" : "saved"}`);
          }}
          onDeleted={(season) => {
            setSelection(null);
            setToast(`${season.name} deleted`);
          }}
          onCancel={() => setSelection(null)}
        />
      ) : (
        <aside
          aria-label="Edit season"
          className="hidden w-[380px] flex-none flex-col items-center justify-center gap-2 border-l border-line bg-raised p-6 text-center lg:flex"
        >
          <p className="font-semibold">No season selected</p>
          <p className="text-[12.5px] text-ink-subtle">
            Pick one from the list to edit it, or add a new one.
          </p>
        </aside>
      )}

      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}
