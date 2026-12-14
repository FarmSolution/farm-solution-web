"use client";

import { useId, useState, useTransition, type ReactNode } from "react";

import {
  deleteMachine,
  logService,
  returnToService,
  saveMachine,
  setOperators,
  setPartners,
  takeOutOfService,
  type MachineInput,
  type MachineResult,
} from "@/actions/machines";
import type { FieldErrors, MachineSummary } from "@/lib/api";
import { useFarmHref } from "@/lib/use-farm-href";

import type { Person } from "./machine-fleet";
import {
  daysUntil,
  formatDate,
  formatNumber,
  hasTank,
  MACHINE_TYPE_LABELS,
  POWER_UNITS,
  specOf,
  STATUS_BADGES,
  STATUS_LABELS,
} from "./machine-labels";

type Draft = {
  name: string;
  make: string;
  model: string;
  year: string;
  registration: string;
  serial_number: string;
  meter_reading: string;
  power_hp: string;
  working_width_m: string;
  capacity_l: string;
  service_interval: string;
  inspection_expires_on: string;
  insurance_expires_on: string;
  in_app: boolean;
  notes: string;
};

function draftOf(machine: MachineSummary): Draft {
  const text = (value: string | number | null) =>
    value === null ? "" : String(value);
  return {
    name: machine.name,
    make: text(machine.make),
    model: text(machine.model),
    year: text(machine.year),
    registration: text(machine.registration),
    serial_number: text(machine.serial_number),
    meter_reading: text(machine.meter_reading),
    power_hp: text(machine.power_hp),
    working_width_m: machine.working_width_m
      ? String(Number(machine.working_width_m))
      : "",
    capacity_l: text(machine.capacity_l),
    service_interval: text(machine.service_interval),
    inspection_expires_on: text(machine.inspection_expires_on),
    insurance_expires_on: text(machine.insurance_expires_on),
    in_app: machine.in_app,
    notes: text(machine.notes),
  };
}

/** Only what changed, in the API's types. */
function changesOf(draft: Draft, initial: Draft): Partial<MachineInput> {
  const changes: Record<string, unknown> = {};
  const numbers = [
    "year",
    "meter_reading",
    "power_hp",
    "capacity_l",
    "service_interval",
  ];
  for (const key of Object.keys(draft) as (keyof Draft)[]) {
    if (draft[key] === initial[key]) continue;
    const value = draft[key];
    if (typeof value === "boolean") changes[key] = value;
    else if (key === "name") changes[key] = value.trim();
    else if (!value.trim()) changes[key] = null;
    else changes[key] = numbers.includes(key) ? Number(value) : value.trim();
  }
  return changes;
}

export function MachinePanel({
  farm,
  seasonName,
  machine,
  machines,
  people,
  canManage,
  canLogService,
  onDone,
}: {
  farm: { id: number; timezone: string };
  seasonName: string | null;
  machine: MachineSummary;
  machines: MachineSummary[];
  people: Person[];
  canManage: boolean;
  canLogService: boolean;
  onDone: (message: string, gone?: boolean) => void;
}) {
  const initial = draftOf(machine);
  const href = useFarmHref();
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<
    "idle" | "service" | "outage" | "delete"
  >("idle");
  const [pending, startTransition] = useTransition();

  const changes = changesOf(draft, initial);
  const dirty = Object.keys(changes).length > 0;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const type = machine.machine_type;
  const spec = specOf(type);
  const out = machine.status === "out_of_service";

  const run = <T,>(
    action: () => Promise<MachineResult<T>>,
    success: string,
    gone?: boolean,
  ) =>
    startTransition(async () => {
      setMessage(null);
      const result = await action();
      if (result.ok) {
        setErrors({});
        setMode("idle");
        onDone(success, gone);
      } else {
        setErrors(result.errors ?? {});
        setMessage(result.message ?? "That didn't work. Try again.");
      }
    });

  const partners = machines.filter((other) =>
    machine.partner_ids.includes(other.id),
  );
  const pairable = machines.filter(
    (other) =>
      other.id !== machine.id &&
      !machine.partner_ids.includes(other.id) &&
      POWER_UNITS.includes(other.machine_type) !==
        POWER_UNITS.includes(type),
  );
  const drivers = people.filter((person) =>
    machine.operator_ids.includes(person.id),
  );
  const addableDrivers = people.filter(
    (person) => !machine.operator_ids.includes(person.id),
  );

  return (
    <aside
      aria-label="Machine details"
      className="flex w-[400px] flex-none flex-col border-l border-line bg-raised"
    >
      <div className="flex items-start gap-2.5 border-b border-line py-3.5 pr-3.5 pl-[18px]">
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] text-ink-subtle">
            {MACHINE_TYPE_LABELS[type]}
            {machine.year ? ` · ${machine.year}` : ""}
          </p>
          <h2 className="mt-px truncate text-[17px] leading-[22px] font-semibold">
            {draft.name.trim() || machine.name}
          </h2>
        </div>
        <span
          className={`inline-flex h-[22px] items-center rounded px-2 text-[11.5px] font-medium ${STATUS_BADGES[machine.status]}`}
        >
          {STATUS_LABELS[machine.status]}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-[18px] py-4">
        {machine.in_use && (
          <Banner tone="info">
            In use
            {machine.in_use.operator ? ` by ${machine.in_use.operator}` : ""} ·{" "}
            {machine.in_use.field_name} · since{" "}
            <span suppressHydrationWarning>
              {new Intl.DateTimeFormat("en-GB", {
                timeZone: farm.timezone,
                hour: "2-digit",
                minute: "2-digit",
              }).format(new Date(machine.in_use.since))}
            </span>
          </Banner>
        )}
        {out && (
          <Banner tone="danger">
            {machine.out_of_service_note ??
              "Out of service. Hidden from the operator app until it is back."}
          </Banner>
        )}

        <fieldset
          disabled={!canManage}
          className="grid grid-cols-2 gap-2.5"
        >
          <legend className="sr-only">Details</legend>
          <TextField
            label="Name in the app"
            value={draft.name}
            onChange={(value) => set("name", value)}
            error={errors.name?.[0]}
            wide
          />
          <TextField
            label="Make"
            value={draft.make}
            onChange={(value) => set("make", value)}
          />
          <TextField
            label="Model"
            value={draft.model}
            onChange={(value) => set("model", value)}
          />
          <TextField
            label="Registration"
            value={draft.registration}
            onChange={(value) => set("registration", value)}
            mono
          />
          <TextField
            label="Serial / VIN"
            value={draft.serial_number}
            onChange={(value) => set("serial_number", value)}
            mono
          />
          <TextField
            label="Year"
            value={draft.year}
            onChange={(value) => set("year", value)}
            numeric
            error={errors.year?.[0]}
          />
          {spec === "power" && (
            <TextField
              label="Engine power"
              unit="hp"
              value={draft.power_hp}
              onChange={(value) => set("power_hp", value)}
              numeric
            />
          )}
          {spec === "width" && (
            <TextField
              label="Working width"
              unit="m"
              value={draft.working_width_m}
              onChange={(value) => set("working_width_m", value)}
              numeric
            />
          )}
          {hasTank(type) && (
            <TextField
              label={type === "sprayer" ? "Tank" : "Hopper"}
              unit="L"
              value={draft.capacity_l}
              onChange={(value) => set("capacity_l", value)}
              numeric
            />
          )}
          {machine.meter_unit && (
            <>
              <TextField
                label={
                  machine.meter_unit === "h" ? "Engine hours" : "Odometer"
                }
                unit={machine.meter_unit}
                value={draft.meter_reading}
                onChange={(value) => set("meter_reading", value)}
                numeric
                error={errors.meter_reading?.[0]}
              />
              <TextField
                label="Service every"
                unit={machine.meter_unit}
                value={draft.service_interval}
                onChange={(value) => set("service_interval", value)}
                numeric
              />
            </>
          )}
          <label className="col-span-2 flex items-center gap-2 text-[12.5px] text-ink-muted">
            <input
              type="checkbox"
              checked={draft.in_app}
              onChange={(event) => set("in_app", event.target.checked)}
              className="m-0 size-4 accent-accent"
            />
            Show in the operator app
          </label>
        </fieldset>

        <section className="flex flex-col gap-2">
          <div className="flex items-center">
            <span className={`${LABEL} flex-1`}>Service</span>
            {canLogService && mode !== "service" && (
              <button
                type="button"
                onClick={() => setMode("service")}
                className="cursor-pointer text-xs text-accent hover:text-accent-link-hover"
              >
                Log service
              </button>
            )}
          </div>
          {mode === "service" ? (
            <ServiceForm
              machine={machine}
              pending={pending}
              errors={errors}
              onCancel={() => setMode("idle")}
              onSubmit={(service) =>
                run(
                  () => logService(farm.id, machine.id, service),
                  `Service logged for ${machine.name}`,
                )
              }
            />
          ) : (
            <ServiceGauge machine={machine} />
          )}
          <div className="grid grid-cols-2 gap-2 text-[12.5px]">
            <DocumentDate
              label="Technical inspection (ITP)"
              value={draft.inspection_expires_on}
              editable={canManage}
              onChange={(value) => set("inspection_expires_on", value)}
            />
            <DocumentDate
              label="Insurance (RCA)"
              value={draft.insurance_expires_on}
              editable={canManage}
              onChange={(value) => set("insurance_expires_on", value)}
            />
          </div>
        </section>

        <ChipSection
          label={
            POWER_UNITS.includes(type)
              ? "Implements it works with"
              : "Pulled by"
          }
          chips={partners.map((partner) => ({
            id: partner.id,
            name: partner.name,
          }))}
          options={pairable.map((other) => ({
            id: other.id,
            name: other.name,
          }))}
          editable={canManage}
          pending={pending}
          empty="Nothing paired yet"
          onChange={(ids, change) =>
            run(() => setPartners(farm.id, machine.id, ids), change)
          }
        />

        <ChipSection
          label="Usual operators"
          aside={
            <a
              href={href("/users")}
              className="text-xs text-accent hover:text-accent-link-hover"
            >
              Manage users
            </a>
          }
          chips={drivers}
          options={addableDrivers}
          editable={canManage}
          pending={pending}
          round
          empty="Anyone on the farm"
          onChange={(ids, change) =>
            run(() => setOperators(farm.id, machine.id, ids), change)
          }
        />

        <section className="flex flex-col gap-1.5 rounded-lg border border-line p-3">
          <span className={LABEL}>
            {seasonName ? `Season ${seasonName}` : "This season"}
          </span>
          <div className="flex gap-4 text-[12.5px] tabular-nums">
            <span>
              <b className="font-semibold">
                {Number(machine.season.hours).toLocaleString("en-GB")}
              </b>{" "}
              <span className="text-ink-subtle">h worked</span>
            </span>
            <span>
              <b className="font-semibold">{machine.season.operations}</b>{" "}
              <span className="text-ink-subtle">operations</span>
            </span>
            <span>
              <b className="font-semibold">
                {formatNumber(Math.round(Number(machine.season.hectares)))}
              </b>{" "}
              <span className="text-ink-subtle">ha</span>
            </span>
          </div>
        </section>

        {canManage && (
          <TextArea
            label="Notes"
            value={draft.notes}
            onChange={(value) => set("notes", value)}
          />
        )}
      </div>

      {canManage && (
        <div className="flex flex-none flex-col gap-2 border-t border-line px-[18px] py-3">
          {message && (
            <p role="alert" className="text-[12.5px] text-danger-ink">
              {message}
            </p>
          )}
          {mode === "outage" && (
            <OutageForm
              pending={pending}
              onCancel={() => setMode("idle")}
              onSubmit={(note) =>
                run(
                  () => takeOutOfService(farm.id, machine.id, note),
                  `${machine.name} marked out of service`,
                )
              }
            />
          )}
          {mode === "delete" && (
            <div className="flex flex-col gap-2 rounded-md border border-danger-line bg-danger-bg p-2.5 text-[12.5px] text-danger-ink">
              <p>
                Delete {machine.name}? Its service log goes too. Activities
                that used it keep its name.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMode("idle")}
                  className="h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium text-ink-muted hover:bg-track"
                >
                  Keep it
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => deleteMachine(farm.id, machine.id),
                      `${machine.name} deleted`,
                      true,
                    )
                  }
                  className="h-7 cursor-pointer rounded-md bg-danger px-2.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {pending ? "Deleting…" : "Delete machine"}
                </button>
              </div>
            </div>
          )}
          {mode !== "outage" && mode !== "delete" && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  out
                    ? run(
                        () => returnToService(farm.id, machine.id),
                        `${machine.name} is back in service`,
                      )
                    : setMode("outage")
                }
                className={`h-8 cursor-pointer rounded-md border px-3 text-[12.5px] font-medium hover:bg-track disabled:opacity-50 ${out ? "border-line-strong text-ink" : "border-danger-line text-danger-ink"}`}
              >
                {out ? "Back in service" : "Mark out of service"}
              </button>
              <button
                type="button"
                onClick={() => setMode("delete")}
                aria-label={`Delete ${machine.name}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-md text-ink-subtle hover:bg-track hover:text-danger-ink"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                </svg>
              </button>
              <span className="flex-1" />
              {dirty && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(initial);
                    setErrors({});
                  }}
                  disabled={pending}
                  className="h-8 cursor-pointer rounded-md px-3 text-[12.5px] font-medium text-ink-muted hover:bg-track"
                >
                  Discard
                </button>
              )}
              <button
                type="button"
                disabled={pending || !dirty}
                onClick={() =>
                  run(
                    () => saveMachine(farm.id, machine.id, changes),
                    `${draft.name.trim() || machine.name} saved`,
                  )
                }
                className="h-8 cursor-pointer rounded-md bg-accent px-3.5 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? "Saving…" : "Save changes"}
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}

function ServiceGauge({ machine }: { machine: MachineSummary }) {
  const unit = machine.meter_unit;
  const interval = machine.service_interval;
  const left = machine.service_left;

  if (!unit)
    return (
      <div className={CARD}>
        <span className="text-[12.5px] text-ink-muted">
          Counted by the machine it works with. Inspect it before each season.
        </span>
        <span className="text-xs text-ink-subtle">
          {machine.last_serviced_on
            ? `Last serviced ${formatDate(machine.last_serviced_on)}`
            : "No service logged yet"}
        </span>
      </div>
    );

  const done =
    interval && left !== null
      ? Math.min(100, Math.max(0, Math.round(((interval - left) / interval) * 100)))
      : 0;
  const color =
    interval && left !== null && left * 10 <= interval
      ? "bg-warning text-warning-ink"
      : "bg-accent text-accent-soft-ink";

  return (
    <div className={CARD}>
      <div className="flex items-baseline gap-2">
        <span className="text-[15px] font-semibold tabular-nums">
          {machine.meter_reading !== null
            ? `${formatNumber(machine.meter_reading)} ${unit}`
            : "No reading yet"}
        </span>
        <span className="flex-1" />
        {interval && left !== null && (
          <span
            className={`text-xs tabular-nums ${color.split(" ")[1]}`}
          >
            {left > 0
              ? `${formatNumber(left)} ${unit} to next service`
              : "Service overdue"}
          </span>
        )}
      </div>
      {interval && left !== null && (
        <div
          role="meter"
          aria-label="Service interval used"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 overflow-hidden rounded-full bg-track"
        >
          <div
            className={`h-1.5 rounded-full ${color.split(" ")[0]}`}
            style={{ width: `${done}%` }}
          />
        </div>
      )}
      <span className="text-xs text-ink-subtle tabular-nums">
        {interval
          ? `Last service at ${formatNumber(machine.last_service_reading ?? 0)} ${unit} · every ${formatNumber(interval)} ${unit}`
          : "Set a service interval to count down to the next service"}
        {machine.last_serviced_on &&
          ` · ${formatDate(machine.last_serviced_on)}`}
      </span>
    </div>
  );
}

function ServiceForm({
  machine,
  pending,
  errors,
  onCancel,
  onSubmit,
}: {
  machine: MachineSummary;
  pending: boolean;
  errors: FieldErrors;
  onCancel: () => void;
  onSubmit: (service: {
    performed_on: string;
    reading: number | null;
    notes: string | null;
  }) => void;
}) {
  const [performedOn, setPerformedOn] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [reading, setReading] = useState(
    machine.meter_reading === null ? "" : String(machine.meter_reading),
  );
  const [notes, setNotes] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          performed_on: performedOn,
          reading: machine.meter_unit && reading ? Number(reading) : null,
          notes: notes.trim() || null,
        });
      }}
      className={`${CARD} gap-2.5`}
    >
      <div className="grid grid-cols-2 gap-2.5">
        <TextField
          label="Done on"
          type="date"
          value={performedOn}
          onChange={setPerformedOn}
          error={errors.performed_on?.[0]}
        />
        {machine.meter_unit && (
          <TextField
            label="Meter reading"
            unit={machine.meter_unit}
            value={reading}
            onChange={setReading}
            numeric
            error={errors.reading?.[0]}
          />
        )}
      </div>
      <TextArea
        label="What was done"
        value={notes}
        onChange={setNotes}
        placeholder="Oil and filters, greased the PTO…"
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium text-ink-muted hover:bg-track"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="h-7 cursor-pointer rounded-md bg-accent px-2.5 text-xs font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-50"
        >
          {pending ? "Logging…" : "Log service"}
        </button>
      </div>
    </form>
  );
}

function OutageForm({
  pending,
  onCancel,
  onSubmit,
}: {
  pending: boolean;
  onCancel: () => void;
  onSubmit: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(note);
      }}
      className="flex flex-col gap-2 rounded-md border border-danger-line bg-danger-bg p-2.5"
    >
      <TextField
        label="What's wrong · optional"
        value={note}
        onChange={setNote}
        placeholder="e.g. Bearing on disc gang 2, part ordered"
        autoFocus
      />
      <p className="text-xs text-ink-muted">
        It disappears from the operator app until it is back in service.
      </p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium text-ink-muted hover:bg-track"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="h-7 cursor-pointer rounded-md bg-danger px-2.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          Mark out of service
        </button>
      </div>
    </form>
  );
}

function DocumentDate({
  label,
  value,
  editable,
  onChange,
}: {
  label: string;
  value: string;
  editable: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const days = value ? daysUntil(value) : null;
  const tone =
    days === null
      ? "text-ink-subtle"
      : days < 0
        ? "text-danger-ink"
        : days <= 30
          ? "text-warning-ink"
          : "text-ink";
  return (
    <div className="flex flex-col gap-1 rounded-md border border-line px-2.5 py-2">
      <label htmlFor={id} className="text-[11.5px] text-ink-subtle">
        {label}
      </label>
      {editable ? (
        <input
          id={id}
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`min-w-0 bg-transparent tabular-nums scheme-dark focus:outline-none ${tone}`}
        />
      ) : (
        <span id={id} className={`tabular-nums ${tone}`}>
          {value ? formatDate(value) : "Not recorded"}
        </span>
      )}
      {days !== null && (
        <span
          className={`text-[11px] ${tone}`}
          suppressHydrationWarning
        >
          {days < 0
            ? "Expired"
            : days <= 30
              ? `Expires in ${days} ${days === 1 ? "day" : "days"}`
              : `Valid to ${formatDate(value)}`}
        </span>
      )}
    </div>
  );
}

function ChipSection({
  label,
  aside,
  chips,
  options,
  editable,
  pending,
  round,
  empty,
  onChange,
}: {
  label: string;
  aside?: ReactNode;
  chips: Person[];
  options: Person[];
  editable: boolean;
  pending: boolean;
  round?: boolean;
  empty: string;
  onChange: (ids: number[], message: string) => void;
}) {
  const id = useId();
  const ids = chips.map((chip) => chip.id);
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center">
        <span className={`${LABEL} flex-1`} id={id}>
          {label}
        </span>
        {aside}
      </div>
      <ul aria-labelledby={id} className="flex flex-wrap gap-1.5">
        {chips.length === 0 && (
          <li className="flex h-[26px] items-center text-[12.5px] text-ink-subtle">
            {empty}
          </li>
        )}
        {chips.map((chip) => (
          <li
            key={chip.id}
            className={`flex h-[26px] items-center gap-1.5 bg-track text-[12.5px] ${round ? "rounded-full pr-1 pl-1" : "rounded pr-1 pl-2.5"}`}
          >
            {round && (
              <span className="flex size-5 items-center justify-center rounded-full bg-[#3A332C] text-[10px] font-semibold text-[#D9B996]">
                {chip.name
                  .split(/\s+/)
                  .map((word) => word[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </span>
            )}
            {chip.name}
            {editable && (
              <button
                type="button"
                disabled={pending}
                aria-label={`Remove ${chip.name}`}
                onClick={() =>
                  onChange(
                    ids.filter((other) => other !== chip.id),
                    `${chip.name} removed`,
                  )
                }
                className="flex size-5 cursor-pointer items-center justify-center rounded text-ink-subtle hover:bg-selected hover:text-ink"
              >
                <svg
                  width="11"
                  height="11"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </li>
        ))}
        {editable && options.length > 0 && (
          <li>
            <select
              aria-label={`Add to ${label.toLowerCase()}`}
              value=""
              disabled={pending}
              onChange={(event) => {
                const added = options.find(
                  (option) => option.id === Number(event.target.value),
                );
                if (added)
                  onChange([...ids, added.id], `${added.name} added`);
              }}
              className="h-[26px] cursor-pointer rounded border border-dashed border-line-strong bg-transparent px-2 text-[12.5px] text-ink-muted scheme-dark"
            >
              <option value="">+ Add</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </li>
        )}
      </ul>
    </section>
  );
}

function Banner({
  tone,
  children,
}: {
  tone: "info" | "danger";
  children: ReactNode;
}) {
  return (
    <div
      className={`flex gap-2.5 rounded-lg border px-3 py-2.5 text-[12.5px] ${
        tone === "info"
          ? "border-[#2E4C68] bg-[#1F3347]"
          : "border-danger-line bg-danger-bg"
      }`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke={tone === "info" ? "#8FB7DC" : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mt-px flex-none text-danger-ink"
      >
        {tone === "info" ? (
          <>
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
            <circle cx="12" cy="10" r="3" />
          </>
        ) : (
          <path d="M7.9 2h8.2L22 7.9v8.2L16.1 22H7.9L2 16.1V7.9zM12 8v4M12 16h.01" />
        )}
      </svg>
      <span>{children}</span>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  error,
  unit,
  numeric,
  mono,
  wide,
  type = "text",
  placeholder,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  unit?: string;
  numeric?: boolean;
  mono?: boolean;
  wide?: boolean;
  type?: "text" | "date";
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${wide ? "col-span-2" : ""}`}>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <span
        className={`flex h-8 items-center gap-2 rounded-md border bg-sunken px-2.5 focus-within:border-focus ${error ? "border-danger" : "border-line-strong"}`}
      >
        <input
          id={id}
          type={type}
          inputMode={numeric ? "decimal" : undefined}
          value={value}
          placeholder={placeholder}
          autoFocus={autoFocus}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error) || undefined}
          className={`min-w-0 flex-1 bg-transparent text-ink focus:outline-none disabled:text-ink-muted ${numeric ? "tabular-nums" : ""} ${mono ? "font-mono text-[12px]" : "text-[13px]"} ${type === "date" ? "scheme-dark" : ""}`}
        />
        {unit && <span className="text-xs text-ink-subtle">{unit}</span>}
      </span>
      {error && <p className="text-xs text-danger-ink">{error}</p>}
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-y rounded-md border border-line-strong bg-sunken px-2.5 py-2 text-[13px] text-ink placeholder:text-ink-subtle focus:border-focus focus:outline-none"
      />
    </div>
  );
}

const LABEL = "text-xs font-medium text-ink-muted";
const CARD =
  "flex flex-col gap-2 rounded-lg border border-line bg-sunken p-3";
