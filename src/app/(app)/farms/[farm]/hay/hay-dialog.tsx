"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export const LABEL = "text-xs font-medium text-ink-muted";

export const BUTTON =
  "h-8 cursor-pointer rounded-md border border-line-strong px-3 text-[12.5px] font-medium hover:bg-selected disabled:cursor-default disabled:opacity-50";

export const PRIMARY =
  "h-8 cursor-pointer rounded-md bg-accent px-3.5 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-default disabled:opacity-50";

export const INPUT =
  "h-8 w-full min-w-0 rounded-md border border-line-strong bg-sunken px-2.5 text-[13px] text-ink focus:border-focus focus:outline-none";

/** A modal with a title bar and a footer, submitted as a form. */
export function HayDialog({
  title,
  width = 480,
  onClose,
  onSubmit,
  footer,
  children,
}: {
  title: string;
  width?: number;
  onClose: () => void;
  onSubmit: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      style={{ width }}
      className="m-auto max-h-[calc(100vh-32px)] max-w-[calc(100vw-32px)] rounded-[10px] border border-line-strong bg-track p-0 text-ink shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop:bg-[rgba(8,11,14,0.6)]"
    >
      <form
        className="flex max-h-[calc(100vh-34px)] flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="flex items-center pt-4 pr-3 pb-2 pl-5">
          <h2 id={titleId} className="flex-1 text-base font-semibold">
            {title}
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
        <div className="flex min-h-0 flex-col gap-3.5 overflow-auto px-5 pt-1 pb-4">
          {children}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-line-strong px-5 pt-3 pb-4">
          {footer}
        </div>
      </form>
    </dialog>
  );
}

export function NumberInput({
  label,
  value,
  onChange,
  error,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  suffix?: string;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <input
          id={id}
          value={value}
          inputMode="numeric"
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error) || undefined}
          className={`${INPUT} tabular-nums ${error ? "border-danger" : ""}`}
        />
        {suffix && <span className="text-xs text-ink-subtle">{suffix}</span>}
      </div>
      {error && <p className="text-xs text-danger-ink">{error}</p>}
    </div>
  );
}

export function ErrorLine({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-[12.5px] text-danger-ink">
      {message}
    </p>
  ) : null;
}
