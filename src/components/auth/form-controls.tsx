"use client";

import { useState, type ComponentProps, type ReactNode } from "react";

const inputBase =
  "h-10 w-full rounded-md border bg-sunken px-3 text-[13.5px] text-ink placeholder:text-ink-subtle focus:border-focus focus:outline-none focus:ring-3 focus:ring-focus/22";

export function inputClass(invalid?: boolean) {
  return `${inputBase} ${invalid ? "border-danger" : "border-line-strong"}`;
}

export function Field({
  label,
  labelAside,
  hint,
  error,
  children,
}: {
  label: string;
  labelAside?: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-baseline">
        <span className="flex-1 text-[12.5px] font-medium text-ink-muted">
          {label}
        </span>
        {labelAside}
      </span>
      {children}
      {error ? <span className="text-xs text-danger-ink">{error}</span> : hint}
    </label>
  );
}

const EYE =
  "M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z";
const EYE_OFF =
  "M9.9 4.2A10 10 0 0 1 12 4c7 0 10 8 10 8a13 13 0 0 1-1.7 2.7M6.6 6.6A13.5 13.5 0 0 0 2 12s3 8 10 8a9.7 9.7 0 0 0 5.4-1.6M14.1 14.1a3 3 0 1 1-4.2-4.2M2 2l20 20";

export function PasswordInput({
  invalid,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { invalid?: boolean }) {
  const [visible, setVisible] = useState(false);

  return (
    <span className="relative block">
      <input
        {...props}
        type={visible ? "text" : "password"}
        aria-invalid={invalid || undefined}
        className={`${inputClass(invalid)} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute top-1 right-1 flex size-8 cursor-pointer items-center justify-center rounded-md text-ink-subtle hover:text-ink-muted"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={visible ? EYE_OFF : EYE} />
        </svg>
      </button>
    </span>
  );
}

export function SubmitButton({
  children,
  disabled,
  pending,
}: {
  children: ReactNode;
  disabled?: boolean;
  pending?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className="h-10 cursor-pointer rounded-md bg-accent text-sm font-semibold text-on-accent transition-colors duration-120 ease-out hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-track disabled:text-disabled-ink"
    >
      {children}
    </button>
  );
}

export function ErrorAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex gap-2.5 rounded-lg border border-danger-line bg-danger-bg px-3 py-2.5"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mt-px flex-none text-danger-ink"
      >
        <path d="M7.9 2h8.2L22 7.9v8.2L16.1 22H7.9L2 16.1V7.9zM12 8v4M12 16h.01" />
      </svg>
      <span className="text-[12.5px] leading-[18px]">{children}</span>
    </div>
  );
}
