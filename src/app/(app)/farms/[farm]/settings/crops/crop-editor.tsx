"use client";

import { useId, useMemo, useState, useTransition, type ReactNode } from "react";

import { saveCrop, setCropArchived, type CropInput } from "@/actions/crops";
import { formatHectares } from "@/features/gis";
import {
  CROP_CATEGORIES,
  GROWING_SEASONS,
  YIELD_UNITS,
  type Crop,
  type CropUsage,
  type FieldErrors,
  type GrowingSeason,
} from "@/lib/api";

import {
  CATEGORY_LABELS,
  CROP_PALETTE,
  cropColor,
  SEASON_LABELS,
  SEEDING_UNITS,
  YIELD_UNIT_LABELS,
} from "./crop-labels";

type Draft = Omit<
  CropInput,
  | "local_name"
  | "code"
  | "seeding_rate"
  | "seeding_rate_unit"
  | "expected_yield"
  | "sowing_window"
  | "harvest_window"
> & {
  local_name: string;
  code: string;
  seeding_rate: string;
  seeding_rate_unit: string;
  expected_yield: string;
  sowing_window: string;
  harvest_window: string;
};

const NEW_CROP_COLOR = "#6F9BD1";

export function CropEditor({
  farmId,
  crop,
  usage,
  season,
  others,
  onSaved,
  onArchived,
  onCancel,
}: {
  farmId: number;
  crop: Crop | null;
  usage: CropUsage | null;
  season: string | null;
  /** The farm's other active crops, to warn about a colour that's already taken. */
  others: Crop[];
  onSaved: (crop: Crop, created: boolean) => void;
  onArchived: (crop: Crop) => void;
  onCancel: () => void;
}) {
  // Follows the saved crop, so a save or a refresh leaves nothing to discard.
  const initial = useMemo(() => toDraft(crop), [crop]);
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const color = draft.color ?? cropColor({ color: null });
  const clash = others.find(
    (other) => other.color?.toLowerCase() === draft.color?.toLowerCase(),
  );
  const inUse = (usage?.fields ?? 0) > 0;
  const archived = crop?.archived ?? false;

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await saveCrop(farmId, crop?.id ?? null, toInput(draft));
      if (result.ok) {
        setErrors({});
        onSaved(result.crop, !crop);
      } else {
        setErrors(result.errors ?? {});
        setMessage(
          result.errors
            ? null
            : (result.message ?? "The crop couldn't be saved. Try again."),
        );
      }
    });

  const toggleArchived = () =>
    crop &&
    startTransition(async () => {
      setMessage(null);
      const result = await setCropArchived(farmId, crop.id, !archived);
      if (result.ok) onArchived(result.crop);
      else
        setMessage(
          result.message ?? "The crop couldn't be changed. Try again.",
        );
    });

  const discard = () => {
    if (!crop) return onCancel();
    setDraft(initial);
    setErrors({});
    setMessage(null);
  };

  return (
    <aside
      aria-label="Edit crop type"
      className="flex w-[380px] flex-none flex-col border-l border-line bg-raised"
    >
      <div className="flex items-start gap-2.5 border-b border-line py-3.5 pr-3.5 pl-[18px]">
        <span
          className="size-8 flex-none rounded-md"
          style={{ background: color }}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] text-ink-subtle">
            {crop
              ? [
                  crop.code && `APIA ${crop.code}`,
                  CATEGORY_LABELS[crop.category],
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "New crop type"}
          </p>
          <h2 className="mt-px truncate text-[17px] leading-[22px] font-semibold">
            {draft.name.trim() || "Untitled crop"}
          </h2>
        </div>
        {crop && (
          <span
            className={`inline-flex h-[22px] items-center rounded px-2 text-[11.5px] font-medium ${
              archived
                ? "bg-neutral-soft text-neutral-ink"
                : "bg-accent-soft text-accent-soft-ink"
            }`}
          >
            {archived ? "Archived" : "Active"}
          </span>
        )}
      </div>

      <form
        id="crop-form"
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
                placeholder="e.g. Winter triticale"
                aria-invalid={Boolean(errors.name) || undefined}
                autoFocus={!crop}
                className={`${INPUT} ${errors.name ? "border-danger" : ""}`}
              />
            )}
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Local name" error={errors.local_name?.[0]}>
              {(id) => (
                <input
                  id={id}
                  value={draft.local_name}
                  onChange={(event) => set("local_name", event.target.value)}
                  className={INPUT}
                />
              )}
            </Field>
            <Field label="APIA crop code" error={errors.code?.[0]}>
              {(id) => (
                <input
                  id={id}
                  value={draft.code}
                  onChange={(event) => set("code", event.target.value)}
                  spellCheck={false}
                  className={`${INPUT} font-mono text-[12.5px]`}
                />
              )}
            </Field>
            <Field label="Category">
              {(id) => (
                <select
                  id={id}
                  value={draft.category}
                  onChange={(event) =>
                    set("category", event.target.value as Draft["category"])
                  }
                  className={INPUT}
                >
                  {CROP_CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {CATEGORY_LABELS[value]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Season">
              {(id) => (
                <select
                  id={id}
                  value={draft.growing_season ?? ""}
                  onChange={(event) =>
                    set(
                      "growing_season",
                      (event.target.value || null) as GrowingSeason | null,
                    )
                  }
                  className={INPUT}
                >
                  <option value="">—</option>
                  {GROWING_SEASONS.map((value) => (
                    <option key={value} value={value}>
                      {SEASON_LABELS[value]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <span className={LABEL} id="crop-color-label">
            Map colour
          </span>
          <div
            role="radiogroup"
            aria-labelledby="crop-color-label"
            className="grid grid-cols-10 gap-1.5"
          >
            {CROP_PALETTE.map((hex) => {
              const checked = hex.toLowerCase() === draft.color?.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  aria-label={hex}
                  onClick={() => set("color", hex)}
                  className={`h-[26px] cursor-pointer rounded ${checked ? "shadow-[0_0_0_2px_var(--color-raised),0_0_0_4px_var(--color-ink)]" : ""}`}
                  style={{ background: hex }}
                />
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-subtle">
            <span>Preview on satellite</span>
            <span
              className="relative h-7 flex-1 overflow-hidden rounded bg-[#3E3B2E]"
              aria-hidden="true"
            >
              <span
                className="absolute top-[5px] left-3 h-[18px] w-[120px] rounded-sm border-[1.5px]"
                style={{ borderColor: color, background: `${color}4D` }}
              />
            </span>
          </div>
          {clash && (
            <p className="text-xs text-warning">
              Also used by {clash.name}. Pick another so they stay apart on the
              map.
            </p>
          )}
        </section>

        <Varieties
          varieties={draft.varieties}
          onChange={(varieties) => set("varieties", varieties)}
          error={firstError(errors, "varieties")}
        />

        <section className="flex flex-col gap-2.5">
          <span className={LABEL}>
            Agronomic defaults{" "}
            <span className="font-normal text-ink-subtle">
              · prefill new activities
            </span>
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Seeding rate" small error={errors.seeding_rate?.[0]}>
              {(id) => (
                <span
                  className={`${INPUT} flex items-center gap-1 pr-1 focus-within:border-focus`}
                >
                  <input
                    id={id}
                    inputMode="decimal"
                    value={draft.seeding_rate}
                    onChange={(event) =>
                      set("seeding_rate", event.target.value)
                    }
                    className="min-w-0 flex-1 bg-transparent tabular-nums outline-none"
                  />
                  <select
                    aria-label="Seeding rate unit"
                    value={draft.seeding_rate_unit}
                    onChange={(event) =>
                      set("seeding_rate_unit", event.target.value)
                    }
                    className="bg-transparent text-xs text-ink-subtle outline-none"
                  >
                    {SEEDING_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </span>
              )}
            </Field>
            <Field
              label="Expected yield"
              small
              error={errors.expected_yield?.[0]}
            >
              {(id) => (
                <span
                  className={`${INPUT} flex items-center gap-1 pr-1 focus-within:border-focus`}
                >
                  <input
                    id={id}
                    inputMode="decimal"
                    value={draft.expected_yield}
                    onChange={(event) =>
                      set("expected_yield", event.target.value)
                    }
                    className="min-w-0 flex-1 bg-transparent tabular-nums outline-none"
                  />
                  <select
                    aria-label="Yield unit"
                    value={draft.default_yield_unit}
                    onChange={(event) =>
                      set(
                        "default_yield_unit",
                        event.target.value as Draft["default_yield_unit"],
                      )
                    }
                    className="bg-transparent text-xs text-ink-subtle outline-none"
                  >
                    {YIELD_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {YIELD_UNIT_LABELS[unit]}
                      </option>
                    ))}
                  </select>
                </span>
              )}
            </Field>
            <Field
              label="Sowing window"
              small
              error={errors.sowing_window?.[0]}
            >
              {(id) => (
                <input
                  id={id}
                  value={draft.sowing_window}
                  onChange={(event) => set("sowing_window", event.target.value)}
                  placeholder="01 Oct – 31 Oct"
                  className={INPUT}
                />
              )}
            </Field>
            <Field
              label="Harvest window"
              small
              error={errors.harvest_window?.[0]}
            >
              {(id) => (
                <input
                  id={id}
                  value={draft.harvest_window}
                  onChange={(event) =>
                    set("harvest_window", event.target.value)
                  }
                  placeholder="05 Jul – 25 Jul"
                  className={INPUT}
                />
              )}
            </Field>
          </div>
        </section>

        {crop && (
          <section className="flex flex-col gap-2 rounded-lg border border-line bg-sunken p-3">
            <span className={LABEL}>Usage</span>
            <span className="text-[12.5px] tabular-nums">
              {usageLine(usage, season)}
            </span>
            <span className="text-xs text-ink-subtle">
              {inUse
                ? "Crop types in use can be archived only after their fields change crop. History keeps the name and colour."
                : "Archived crops disappear from pickers but stay in past records and reports."}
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
        <div className="flex items-center gap-2">
          {crop && (
            <button
              type="button"
              onClick={toggleArchived}
              disabled={pending || (!archived && inUse)}
              title={
                !archived && inUse
                  ? `In use on ${usage!.fields} ${usage!.fields === 1 ? "field" : "fields"} this season`
                  : undefined
              }
              className="h-8 cursor-pointer rounded-md border border-line-strong px-3 text-[12.5px] font-medium hover:bg-track disabled:cursor-not-allowed disabled:border-line disabled:text-disabled-ink disabled:hover:bg-transparent"
            >
              {archived ? "Restore" : "Archive"}
            </button>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={discard}
            disabled={pending || (Boolean(crop) && !dirty)}
            className="h-8 cursor-pointer rounded-md px-3 text-[12.5px] font-medium text-ink-muted hover:bg-track disabled:cursor-not-allowed disabled:text-disabled-ink disabled:hover:bg-transparent"
          >
            {crop ? "Discard" : "Cancel"}
          </button>
          <button
            type="submit"
            form="crop-form"
            disabled={pending || (Boolean(crop) && !dirty)}
            className="h-8 cursor-pointer rounded-md bg-accent px-3.5 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Saving…" : crop ? "Save" : "Add crop type"}
          </button>
        </div>
      </div>
    </aside>
  );
}

function Varieties({
  varieties,
  onChange,
  error,
}: {
  varieties: string[];
  onChange: (varieties: string[]) => void;
  error?: string;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  const add = () => {
    const variety = name.trim();
    if (
      variety &&
      !varieties.some(
        (existing) => existing.toLowerCase() === variety.toLowerCase(),
      )
    ) {
      onChange([...varieties, variety]);
    }
    setName("");
    setAdding(false);
  };

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center">
        <span className={`${LABEL} flex-1`}>Varieties</span>
        <span className="text-xs text-ink-subtle tabular-nums">
          {varieties.length}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {varieties.map((variety) => (
          <span
            key={variety}
            className="flex h-[26px] items-center gap-1 rounded bg-track pr-1 pl-[9px] text-[12.5px]"
          >
            {variety}
            <button
              type="button"
              onClick={() =>
                onChange(varieties.filter((existing) => existing !== variety))
              }
              aria-label={`Remove ${variety}`}
              className="flex size-[18px] cursor-pointer items-center justify-center rounded-[3px] text-ink-subtle hover:bg-line-strong hover:text-ink"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </span>
        ))}
        {adding ? (
          <input
            autoFocus
            aria-label="New variety"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={add}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              } else if (event.key === "Escape") {
                event.stopPropagation();
                setName("");
                setAdding(false);
              }
            }}
            placeholder="Variety name"
            className="h-[26px] w-36 rounded border border-focus bg-sunken px-2 text-[12.5px] outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex h-[26px] cursor-pointer items-center gap-1 rounded border border-dashed border-line-strong px-[9px] text-[12.5px] text-ink-muted hover:text-ink"
          >
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M12 5v14" />
            </svg>
            Add variety
          </button>
        )}
      </div>
      {error && <p className="text-xs text-danger-ink">{error}</p>}
    </section>
  );
}

function Field({
  label,
  error,
  small,
  children,
}: {
  label: string;
  error?: string;
  small?: boolean;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label
        htmlFor={id}
        className={small ? "text-[11.5px] text-ink-subtle" : LABEL}
      >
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

function usageLine(usage: CropUsage | null, season: string | null) {
  if (!season) return "No active season, so nothing is planted right now";
  if (!usage?.fields) return "Not used on any field this season";
  const past = usage.seasons - 1;
  return [
    `${usage.fields} ${usage.fields === 1 ? "field" : "fields"} · ${formatHectares(usage.hectares)} ha in ${season}`,
    past > 0 && `${past} past ${past === 1 ? "season" : "seasons"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

function firstError(errors: FieldErrors, prefix: string) {
  return Object.entries(errors).find(
    ([key]) => key === prefix || key.startsWith(`${prefix}.`),
  )?.[1][0];
}

function toDraft(crop: Crop | null): Draft {
  return {
    name: crop?.name ?? "",
    local_name: crop?.local_name ?? "",
    code: crop?.code ?? "",
    category: crop?.category ?? "cereal",
    growing_season: crop?.growing_season ?? null,
    color: crop ? crop.color : NEW_CROP_COLOR,
    varieties: crop?.varieties ?? [],
    seeding_rate: crop?.seeding_rate ? trimDecimal(crop.seeding_rate) : "",
    seeding_rate_unit: crop?.seeding_rate_unit ?? "kg/ha",
    expected_yield: crop?.expected_yield
      ? trimDecimal(crop.expected_yield)
      : "",
    default_yield_unit: crop?.default_yield_unit ?? "t",
    sowing_window: crop?.sowing_window ?? "",
    harvest_window: crop?.harvest_window ?? "",
  };
}

function toInput(draft: Draft): CropInput {
  const text = (value: string) => value.trim() || null;
  return {
    ...draft,
    name: draft.name.trim(),
    local_name: text(draft.local_name),
    code: text(draft.code),
    seeding_rate: text(draft.seeding_rate)?.replace(",", ".") ?? null,
    seeding_rate_unit: text(draft.seeding_rate)
      ? draft.seeding_rate_unit
      : null,
    expected_yield: text(draft.expected_yield)?.replace(",", ".") ?? null,
    sowing_window: text(draft.sowing_window),
    harvest_window: text(draft.harvest_window),
  };
}

/** "220.000" from the API reads as "220" in the form. */
function trimDecimal(value: string) {
  return value.includes(".") ? value.replace(/\.?0+$/, "") : value;
}
