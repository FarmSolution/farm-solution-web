"use client";

import { useId } from "react";

import type { Metadata } from "@/lib/api";

export type MetadataRow = {
  id: string;
  key: string;
  value: string;
  original?: unknown;
};

let nextId = 0;
const rowId = () => `row-${nextId++}`;

function display(value: unknown) {
  if (value === null || value === undefined) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export function toRows(metadata: Metadata | undefined): MetadataRow[] {
  return Object.entries(metadata ?? {}).map(([key, value]) => ({
    id: rowId(),
    key,
    value: display(value),
    original: value,
  }));
}

// Unedited values keep their original type, so a number imported from a shapefile stays a number.
export function fromRows(rows: MetadataRow[]): Metadata {
  const metadata: Metadata = {};
  for (const row of rows) {
    const key = row.key.trim();
    if (!key) continue;
    const unchanged =
      row.original !== undefined && row.value === display(row.original);
    metadata[key] = unchanged ? row.original : row.value;
  }
  return metadata;
}

export function MetadataEditor({
  rows,
  error,
  onChange,
}: {
  rows: MetadataRow[];
  error?: string;
  onChange: (rows: MetadataRow[]) => void;
}) {
  const headingId = useId();
  const keys = rows.map((row) => row.key.trim().toLowerCase());
  const duplicate = (row: MetadataRow) =>
    row.key.trim() !== "" &&
    keys.filter((key) => key === row.key.trim().toLowerCase()).length > 1;
  const set = (id: string, patch: Partial<MetadataRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1.5">
      <div className="flex items-baseline">
        <h3
          id={headingId}
          className="flex-1 text-[12.5px] font-medium text-ink-muted"
        >
          Metadata
        </h3>
        <span className="text-xs text-ink-subtle">
          {rows.length} {rows.length === 1 ? "property" : "properties"}
        </span>
      </div>

      {rows.length > 0 && (
        <div className="overflow-hidden rounded-md border border-line">
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex items-center border-b border-line-soft last:border-b-0"
            >
              <input
                value={row.key}
                onChange={(event) => set(row.id, { key: event.target.value })}
                aria-label="Property name"
                placeholder="Name"
                spellCheck={false}
                aria-invalid={duplicate(row) || undefined}
                className={`h-8 w-[38%] min-w-0 border-r border-line-soft bg-head px-2 font-mono text-[11.5px] focus:bg-raised focus:outline-2 focus:-outline-offset-2 focus:outline-focus ${
                  duplicate(row) ? "text-danger-ink" : "text-ink-muted"
                }`}
              />
              <input
                value={row.value}
                onChange={(event) => set(row.id, { value: event.target.value })}
                aria-label={`Value of ${row.key || "property"}`}
                placeholder="Value"
                className="h-8 min-w-0 flex-1 bg-raised px-2 text-[12.5px] focus:outline-2 focus:-outline-offset-2 focus:outline-focus"
              />
              <button
                type="button"
                onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
                aria-label={`Remove ${row.key || "property"}`}
                className="flex size-8 flex-none cursor-pointer items-center justify-center text-ink-subtle hover:bg-danger-bg hover:text-danger-ink"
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
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {rows.some(duplicate) && (
        <span className="text-xs text-danger-ink">
          Two properties share a name; only the last one is kept.
        </span>
      )}
      {error && <span className="text-xs text-danger-ink">{error}</span>}

      <button
        type="button"
        onClick={() => onChange([...rows, { id: rowId(), key: "", value: "" }])}
        className="flex h-7 cursor-pointer items-center gap-1.5 self-start rounded-md px-1.5 text-[12.5px] font-medium text-accent hover:bg-accent-soft"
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
        >
          <path d="M5 12h14M12 5v14" />
        </svg>
        Add property
      </button>
    </section>
  );
}
