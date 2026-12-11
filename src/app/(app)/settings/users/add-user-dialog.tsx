"use client";

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";

import { addUser, type NewUserInput } from "@/actions/members";
import { PasswordInput } from "@/components/auth/form-controls";
import type { FarmRole, FieldErrors } from "@/lib/api";

import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "./user-labels";

const HOW = [
  {
    key: "email",
    label: "Email an invitation",
    meta: "They set their own password from the link (valid 7 days)",
  },
  {
    key: "password",
    label: "Set a password now",
    meta: "For operators without email access: you hand the password over",
  },
] as const;

export function AddUserDialog({
  farmId,
  canAddOwners,
  onClose,
  onAdded,
}: {
  farmId: number;
  canAddOwners: boolean;
  onClose: () => void;
  onAdded: (message: string, email: string) => void;
}) {
  const [draft, setDraft] = useState<NewUserInput>({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    role: "operator",
    how: "email",
    password: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const set = <K extends keyof NewUserInput>(key: K, value: NewUserInput[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const roles: FarmRole[] = canAddOwners
    ? ["owner", "manager", "operator", "viewer"]
    : ["manager", "operator", "viewer"];
  const name = `${draft.first_name.trim()} ${draft.last_name.trim()}`.trim();

  const submit = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await addUser(farmId, draft);
      if (result.ok) {
        onAdded(
          draft.how === "email"
            ? `Invitation sent to ${draft.email.trim()}`
            : `${name} can now sign in`,
          draft.email.trim().toLowerCase(),
        );
        return;
      }
      setErrors(result.errors ?? {});
      setMessage(
        result.errors
          ? null
          : (result.message ?? "The user couldn't be added. Try again."),
      );
    });

  return (
    <dialog
      ref={dialog}
      aria-labelledby="add-user-title"
      onClose={onClose}
      className="m-auto w-[480px] max-w-[calc(100vw-32px)] rounded-[10px] border border-line-strong bg-track p-0 text-ink shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop:bg-[rgba(8,11,14,0.6)]"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="flex flex-col"
      >
        <div className="flex items-center pt-4 pr-3 pb-2 pl-5">
          <h2 id="add-user-title" className="flex-1 text-base font-semibold">
            Add user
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
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="First name" error={errors.first_name?.[0]}>
              {(id) => (
                <input
                  id={id}
                  value={draft.first_name}
                  onChange={(event) => set("first_name", event.target.value)}
                  autoFocus
                  autoComplete="off"
                  className={input(errors.first_name)}
                />
              )}
            </Field>
            <Field label="Last name" error={errors.last_name?.[0]}>
              {(id) => (
                <input
                  id={id}
                  value={draft.last_name}
                  onChange={(event) => set("last_name", event.target.value)}
                  autoComplete="off"
                  className={input(errors.last_name)}
                />
              )}
            </Field>
          </div>
          <Field label="Email" error={errors.email?.[0] ?? errors.name?.[0]}>
            {(id) => (
              <input
                id={id}
                type="email"
                value={draft.email}
                onChange={(event) => set("email", event.target.value)}
                autoComplete="off"
                className={input(errors.email)}
              />
            )}
          </Field>
          <Field label="Phone · optional" error={errors.phone?.[0]}>
            {(id) => (
              <input
                id={id}
                type="tel"
                value={draft.phone}
                onChange={(event) => set("phone", event.target.value)}
                autoComplete="off"
                className={`${input(errors.phone)} tabular-nums`}
              />
            )}
          </Field>

          <div className="flex flex-col gap-1.5">
            <span className={LABEL} id="add-user-role">
              Role
            </span>
            <div
              role="radiogroup"
              aria-labelledby="add-user-role"
              className="grid gap-1 rounded-md border border-line bg-sunken p-[3px]"
              style={{
                gridTemplateColumns: `repeat(${roles.length}, minmax(0, 1fr))`,
              }}
            >
              {roles.map((role) => (
                <button
                  key={role}
                  type="button"
                  role="radio"
                  aria-checked={draft.role === role}
                  onClick={() => set("role", role)}
                  className={`h-7 cursor-pointer rounded text-[12.5px] font-medium ${
                    draft.role === role
                      ? "bg-track text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {ROLE_LABELS[role]}
                </button>
              ))}
            </div>
            <span className="text-xs text-ink-subtle">
              {ROLE_DESCRIPTIONS[draft.role]}
              {draft.role === "operator"
                ? " · gets the operator app, not the website"
                : ""}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={LABEL} id="add-user-how">
              How they get in
            </span>
            <div
              role="radiogroup"
              aria-labelledby="add-user-how"
              className="flex flex-col gap-1"
            >
              {HOW.map((how) => {
                const on = draft.how === how.key;
                return (
                  <button
                    key={how.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => set("how", how.key)}
                    className={`flex cursor-pointer gap-2.5 rounded-md border px-2.5 py-2 text-left ${on ? "border-accent" : "border-line-strong hover:bg-selected"}`}
                  >
                    <span
                      className={`mt-px size-4 flex-none rounded-full ${on ? "border-[5px] border-accent" : "border-[1.5px] border-line-strong"}`}
                    />
                    <span className="flex flex-col gap-px">
                      <span className="font-medium">{how.label}</span>
                      <span className="text-xs text-ink-subtle">
                        {how.meta}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {draft.how === "password" && (
            <Field
              label="Password"
              error={errors.password?.[0]}
              hint="At least 8 characters. Leave it empty to add someone who already has a FarmSolution account."
            >
              {(id) => (
                <PasswordInput
                  id={id}
                  value={draft.password}
                  onChange={(event) => set("password", event.target.value)}
                  autoComplete="new-password"
                  invalid={Boolean(errors.password)}
                />
              )}
            </Field>
          )}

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
            {pending
              ? "Adding…"
              : draft.how === "email"
                ? "Send invitation"
                : "Create user"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="text-xs text-danger-ink">{error}</p>
      ) : (
        hint && <p className="text-xs text-ink-subtle">{hint}</p>
      )}
    </div>
  );
}

const LABEL = "text-xs font-medium text-ink-muted";

function input(error?: string[]) {
  return `h-8 w-full min-w-0 rounded-md border bg-sunken px-2.5 text-[13px] text-ink focus:border-focus focus:outline-none ${error ? "border-danger" : "border-line-strong"}`;
}
