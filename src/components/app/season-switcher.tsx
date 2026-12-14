"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { viewSeason } from "@/actions/seasons";
import type { Season, SeasonStatus } from "@/lib/api";
import { useFarmHref } from "@/lib/use-farm-href";
import { formatSeasonDates } from "@/lib/season-defaults";

const STATUS: Record<
  SeasonStatus,
  { label: string; badge: string; hint: string }
> = {
  active: {
    label: "Active",
    badge: "bg-accent-soft text-accent-soft-ink",
    hint: "The season you are working in",
  },
  planned: {
    label: "Planning",
    badge: "bg-warning-soft text-warning-ink",
    hint: "Planning ahead",
  },
  closed: {
    label: "Archive",
    badge: "bg-neutral-soft text-neutral-ink",
    hint: "A closed season, for comparison",
  },
};

/** Picks the season every page shows, to plan ahead or look back and compare. */
export function SeasonSwitcher({
  seasons,
  viewed,
}: {
  seasons: Season[];
  viewed: Season | null;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const href = useFarmHref();
  const sorted = [...seasons].sort((a, b) =>
    b.starts_on.localeCompare(a.starts_on),
  );
  const active = seasons.find((season) => season.status === "active") ?? null;

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) =>
      !root.current?.contains(event.target as Node) && setOpen(false);
    const onKey = (event: KeyboardEvent) =>
      event.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (season: Season) => {
    setOpen(false);
    // Picking the active season clears the choice, so the pages follow it when the farm moves on.
    startTransition(() =>
      viewSeason(season.status === "active" ? null : season.id),
    );
  };

  if (seasons.length === 0) {
    return (
      <Link
        href={href("/settings/seasons")}
        className="text-warning-ink underline-offset-2 hover:underline"
      >
        No seasons yet
      </Link>
    );
  }

  const viewingOther = viewed !== null && viewed.status !== "active";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-busy={pending || undefined}
        className={`flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[12.5px] hover:bg-hover ${
          viewingOther
            ? "border-warning bg-warning-soft text-warning-ink"
            : "border-line text-ink-muted"
        } ${pending ? "opacity-60" : ""}`}
      >
        <span>Season {viewed?.name ?? "—"}</span>
        {viewed && viewed.status !== "active" && (
          <span className="rounded px-1 text-[10.5px] font-semibold uppercase tracking-[0.04em]">
            {STATUS[viewed.status].label}
          </span>
        )}
        {!active && (
          <span className="text-[11px] text-warning-ink">· none active</span>
        )}
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-9 left-0 z-[1200] w-[300px] rounded-lg border border-line-strong bg-raised py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
          <p className="px-3 pt-0.5 pb-1.5 text-[11px] text-ink-subtle">
            Show the map, fields, activities and yields of
          </p>
          <ul role="listbox" aria-label="Season">
            {sorted.map((season) => {
              const selected = season.id === viewed?.id;
              return (
                <li key={season.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => pick(season)}
                    title={STATUS[season.status].hint}
                    className={`flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left hover:bg-hover ${selected ? "bg-selected" : ""}`}
                  >
                    <span
                      className="flex w-3.5 flex-none justify-center text-accent"
                      aria-hidden="true"
                    >
                      {selected && (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[12.5px] font-medium">
                        {season.name}
                      </span>
                      <span className="text-[11px] text-ink-subtle tabular-nums">
                        {formatSeasonDates(season)}
                      </span>
                    </span>
                    <span
                      className={`rounded px-1.5 py-px text-[11px] font-medium ${STATUS[season.status].badge}`}
                    >
                      {STATUS[season.status].label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-1.5 flex items-center gap-2 border-t border-line px-3 pt-1.5">
            {viewingOther && active && (
              <button
                type="button"
                onClick={() => pick(active)}
                className="cursor-pointer text-xs font-medium text-accent hover:underline"
              >
                Back to {active.name}
              </button>
            )}
            <span className="flex-1" />
            <Link
              href={href("/settings/seasons")}
              onClick={() => setOpen(false)}
              className="text-xs text-ink-subtle hover:text-ink"
            >
              Manage seasons
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
