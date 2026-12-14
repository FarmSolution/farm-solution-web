"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";

import { addMachine } from "@/actions/machines";
import {
  MACHINE_TYPES,
  type FieldErrors,
  type Machine,
  type MachineType,
} from "@/lib/api";

import { MachineIcon } from "./machine-fleet";
import { MACHINE_TYPE_LABELS, METERED, specOf } from "./machine-labels";

export function AddMachineDialog({
  farmId,
  onClose,
  onAdded,
}: {
  farmId: number;
  onClose: () => void;
  onAdded: (machine: Machine) => void;
}) {
  const [type, setType] = useState<MachineType>("tractor");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [registration, setRegistration] = useState("");
  const [meter, setMeter] = useState("");
  const [serial, setSerial] = useState("");
  const [size, setSize] = useState("");
  const [inApp, setInApp] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const unit = METERED[type];
  const spec = specOf(type);
  const number = (value: string) => (value.trim() ? Number(value) : null);
  const text = (value: string) => value.trim() || null;

  const submit = () =>
    startTransition(async () => {
      setMessage(null);
      if (!make.trim() && !model.trim()) {
        setErrors({ make: ["Enter the make or the model."] });
        return;
      }
      const result = await addMachine(farmId, {
        machine_type: type,
        name: null,
        make: text(make),
        model: text(model),
        year: number(year),
        registration: text(registration),
        serial_number: text(serial),
        meter_reading: unit ? number(meter) : null,
        power_hp: spec === "power" ? number(size) : null,
        working_width_m: spec === "width" ? text(size) : null,
        capacity_l: null,
        service_interval: null,
        inspection_expires_on: null,
        insurance_expires_on: null,
        in_app: inApp,
        notes: spec === null ? text(size) : null,
      });
      if (result.ok) onAdded(result.value);
      else {
        setErrors(result.errors ?? {});
        setMessage(
          result.errors
            ? null
            : (result.message ?? "The machine couldn't be added. Try again."),
        );
      }
    });

  return (
    <dialog
      ref={dialog}
      aria-labelledby="add-machine-title"
      onClose={onClose}
      className="m-auto w-[560px] max-w-[calc(100vw-32px)] rounded-[10px] border border-line-strong bg-track p-0 text-ink shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop:bg-[rgba(8,11,14,0.6)]"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="flex items-center pt-4 pr-3 pb-2 pl-5">
          <h2 id="add-machine-title" className="flex-1 text-base font-semibold">
            Add machine
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-selected"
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

        <div className="flex flex-col gap-3.5 px-5 pt-1 pb-4">
          <div className="flex flex-col gap-1.5">
            <span className={LABEL} id="machine-type-label">
              Type
            </span>
            <div
              role="radiogroup"
              aria-labelledby="machine-type-label"
              className="grid grid-cols-5 gap-1.5"
            >
              {MACHINE_TYPES.map((candidate) => {
                const on = candidate === type;
                return (
                  <button
                    key={candidate}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setType(candidate);
                      setSize("");
                    }}
                    className={`flex h-[62px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg ${
                      on
                        ? "border-[1.5px] border-accent bg-accent-soft text-accent-soft-ink"
                        : "border border-line-strong text-ink hover:bg-selected"
                    }`}
                  >
                    <MachineIcon type={candidate} size={20} />
                    <span className="text-[11.5px] font-medium">
                      {MACHINE_TYPE_LABELS[candidate]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Input
              label="Make"
              value={make}
              onChange={setMake}
              error={errors.make?.[0] ?? errors.name?.[0]}
              autoFocus
            />
            <Input label="Model" value={model} onChange={setModel} />
            <Input
              label="Year"
              value={year}
              onChange={setYear}
              numeric
              error={errors.year?.[0]}
            />
            <Input
              label="Registration · optional"
              value={registration}
              onChange={setRegistration}
              mono
            />
            {unit ? (
              <Input
                label={unit === "km" ? "Odometer (km)" : "Engine hours"}
                value={meter}
                onChange={setMeter}
                numeric
                error={errors.meter_reading?.[0]}
              />
            ) : (
              <Input
                label="Serial number"
                value={serial}
                onChange={setSerial}
                mono
              />
            )}
            <Input
              label={
                spec === "power"
                  ? "Engine power (hp)"
                  : spec === "width"
                    ? "Working width (m)"
                    : "Notes"
              }
              value={size}
              onChange={setSize}
              numeric={spec !== null}
              error={errors.power_hp?.[0] ?? errors.working_width_m?.[0]}
            />
          </div>

          <label className="flex items-center gap-2 text-[12.5px] text-ink-muted">
            <input
              type="checkbox"
              checked={inApp}
              onChange={(event) => setInApp(event.target.checked)}
              className="m-0 size-4 accent-accent"
            />
            Show in the operator app right away
          </label>

          {message && (
            <p role="alert" className="text-[12.5px] text-danger-ink">
              {message}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-line-strong px-5 pt-3 pb-4">
          <button
            type="button"
            onClick={onClose}
            className="h-8 cursor-pointer rounded-md border border-line-strong px-3 text-[12.5px] hover:bg-selected"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending}
            className="h-8 cursor-pointer rounded-md bg-accent px-3.5 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-50"
          >
            {pending ? "Adding…" : "Add machine"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function Input({
  label,
  value,
  onChange,
  error,
  numeric,
  mono,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  numeric?: boolean;
  mono?: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        value={value}
        inputMode={numeric ? "decimal" : undefined}
        autoFocus={autoFocus}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error) || undefined}
        className={`h-8 w-full min-w-0 rounded-md border bg-sunken px-2.5 text-ink focus:border-focus focus:outline-none ${error ? "border-danger" : "border-line-strong"} ${numeric ? "tabular-nums" : ""} ${mono ? "font-mono text-[12px]" : "text-[13px]"}`}
      />
      {error && <p className="text-xs text-danger-ink">{error}</p>}
    </div>
  );
}

const LABEL = "text-xs font-medium text-ink-muted";
