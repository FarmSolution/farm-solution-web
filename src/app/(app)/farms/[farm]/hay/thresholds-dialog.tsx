"use client";

import { useState, useTransition } from "react";

import { saveThresholds, type HayThresholds } from "@/actions/hay";
import type { FieldErrors, Farm } from "@/lib/api";

import {
  BUTTON,
  ErrorLine,
  HayDialog,
  NumberInput,
  PRIMARY,
} from "./hay-dialog";

const FIELDS: { key: keyof HayThresholds; label: string }[] = [
  { key: "rake_moisture", label: "Rake hay at or under" },
  { key: "hay_bale_moisture", label: "Bale hay at or under" },
  { key: "haylage_min_moisture", label: "Wrap haylage from" },
  { key: "haylage_max_moisture", label: "Wrap haylage up to" },
];

/** The farm's moisture targets, which the app's readiness card and the bale quality go by. */
export function ThresholdsDialog({
  farm,
  canEdit,
  onClose,
  onSaved,
}: {
  farm: Farm;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map(({ key }) => [key, String(farm[key])])),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () =>
    startTransition(async () => {
      if (!canEdit) return onClose();
      setMessage(null);
      const result = await saveThresholds(farm.id, {
        rake_moisture: Number(values.rake_moisture),
        hay_bale_moisture: Number(values.hay_bale_moisture),
        haylage_min_moisture: Number(values.haylage_min_moisture),
        haylage_max_moisture: Number(values.haylage_max_moisture),
      });
      if (result.ok) onSaved();
      else {
        setErrors(result.errors ?? {});
        setMessage(result.errors ? null : (result.message ?? "Not saved."));
      }
    });

  return (
    <HayDialog
      title="Moisture targets"
      width={420}
      onClose={onClose}
      onSubmit={submit}
      footer={
        canEdit ? (
          <>
            <button type="button" onClick={onClose} className={BUTTON}>
              Cancel
            </button>
            <button type="submit" disabled={pending} className={PRIMARY}>
              {pending ? "Saving…" : "Save"}
            </button>
          </>
        ) : (
          <button type="button" onClick={onClose} className={BUTTON}>
            Close
          </button>
        )
      }
    >
      <p className="text-[12.5px] text-ink-muted">
        Operators see these in the app when they check the swath, and the bale
        stock marks bales outside them.
        {!canEdit && " Only the farm owner can change them."}
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        {FIELDS.map(({ key, label }) =>
          canEdit ? (
            <NumberInput
              key={key}
              label={label}
              value={values[key]}
              onChange={(value) => setValues({ ...values, [key]: value })}
              error={errors[key]?.[0]}
              suffix="%"
            />
          ) : (
            <div key={key} className="flex flex-col gap-1">
              <span className="text-xs text-ink-subtle">{label}</span>
              <span className="text-[15px] font-semibold tabular-nums">
                {farm[key]} %
              </span>
            </div>
          ),
        )}
      </div>
      <ErrorLine message={message} />
    </HayDialog>
  );
}
