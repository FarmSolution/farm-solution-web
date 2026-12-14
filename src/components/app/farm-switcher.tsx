"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { addFarm, switchFarm, type FarmResult } from "@/actions/farms";
import type { FarmChoice, FarmRole } from "@/lib/api";
import { farmHref } from "@/lib/farm-href";

const ROLE_LABELS: Record<FarmRole, string> = {
  owner: "Owner",
  manager: "Manager",
  operator: "Operator",
  viewer: "Viewer",
};

const AVATARS = [
  "bg-accent-soft text-accent-soft-ink",
  "bg-[#1F3347] text-[#8FB7DC]",
  "bg-[#3A332C] text-[#D9B996]",
  "bg-[#2F2B42] text-[#C3B6E6]",
];

/** Opens another of the account's farms on every page, or sets up a new one. */
export function FarmSwitcher({
  current,
  farms,
}: {
  current: { id: number; name: string };
  farms: FarmChoice[];
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  const close = () => {
    setOpen(false);
    setQuery("");
    setCreating(false);
    setName("");
    setMessage(null);
  };

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => search.current?.focus());
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) =>
      !root.current?.contains(event.target as Node) && close();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  /** Runs the action, then opens its farm on the page given, or the page you are on. */
  const run = (action: () => Promise<FarmResult>, page?: string) =>
    startTransition(async () => {
      setMessage(null);
      const result = await action();
      if (!result.ok) return setMessage(result.message);
      close();
      router.push(
        farmHref(
          result.farmId,
          page ?? pathname.replace(/^\/farms\/[^/]+/, ""),
        ),
      );
    });

  const needle = query.trim().toLowerCase();
  const visible = farms.filter(
    (choice) => !needle || choice.farm.name.toLowerCase().includes(needle),
  );

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-busy={pending || undefined}
        title="Switch farm (Ctrl Shift F)"
        className={`flex h-8 cursor-pointer items-center gap-2 rounded-md pr-2 pl-1 hover:bg-hover ${open ? "bg-hover" : ""} ${pending ? "opacity-60" : ""}`}
      >
        <FarmAvatar farmId={current.id} name={current.name} size="sm" />
        <span className="font-semibold">{current.name}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="text-ink-subtle"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Switch farm"
          className="absolute top-[38px] left-0 z-[1200] flex w-[380px] flex-col rounded-[10px] border border-line-strong bg-raised shadow-[0_12px_32px_rgba(0,0,0,0.28)]"
        >
          <div className="p-2.5">
            <label className="flex h-8 items-center gap-2 rounded-md border border-line bg-sunken px-2 text-ink-subtle focus-within:border-focus">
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
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                ref={search}
                autoFocus
                aria-label="Find a farm"
                placeholder="Find a farm"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink placeholder:text-ink-subtle focus:outline-none"
              />
              <kbd className="rounded border border-line-strong px-1 font-mono text-[10.5px] leading-4">
                Ctrl Shift F
              </kbd>
            </label>
          </div>

          <div className="flex max-h-[360px] flex-col gap-0.5 overflow-auto px-1.5 pb-1.5">
            <p className="px-2 pt-0.5 pb-1 text-[11px] font-medium text-ink-subtle">
              Your farms · {farms.length}
            </p>
            {visible.map((choice) => {
              const selected = choice.farm_id === current.id;
              return (
                <button
                  key={choice.farm_id}
                  type="button"
                  disabled={pending}
                  aria-current={selected || undefined}
                  onClick={() =>
                    selected ? close() : run(() => switchFarm(choice.farm_id))
                  }
                  className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-hover disabled:opacity-60 ${selected ? "bg-selected" : ""}`}
                >
                  <FarmAvatar farmId={choice.farm_id} name={choice.farm.name} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">
                      {choice.farm.name}
                    </span>
                    <span className="text-[11.5px] text-ink-subtle tabular-nums">
                      {choice.fields_count === 1
                        ? "1 field"
                        : `${choice.fields_count} fields`}
                    </span>
                  </span>
                  <span className="rounded bg-neutral-soft px-1.5 py-px text-[11px] font-medium text-neutral-ink">
                    {ROLE_LABELS[choice.role]}
                  </span>
                  <span
                    className="flex w-4 justify-center text-accent"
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
                </button>
              );
            })}
            {visible.length === 0 && (
              <p className="px-2 py-3 text-[12.5px] text-ink-subtle">
                No farm matches “{query.trim()}”.
              </p>
            )}
          </div>

          {message && (
            <p role="alert" className="px-3 pb-2 text-[12.5px] text-danger-ink">
              {message}
            </p>
          )}

          {creating ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                run(() => addFarm(name), "/fields");
              }}
              className="flex gap-1.5 border-t border-line p-2"
            >
              <input
                autoFocus
                aria-label="New farm name"
                placeholder="Farm name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-8 min-w-0 flex-1 rounded-md border border-line bg-sunken px-2 text-[12.5px] focus:border-focus focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="h-8 cursor-pointer rounded-md px-2.5 text-[12.5px] text-ink-muted hover:bg-hover"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="h-8 cursor-pointer rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-60"
              >
                {pending ? "Creating…" : "Create"}
              </button>
            </form>
          ) : (
            <div className="flex gap-1 border-t border-line p-1.5">
              <Link
                href={farmHref(current.id, "/settings")}
                onClick={close}
                className="flex h-8 flex-1 items-center gap-2 rounded-md px-2 text-[12.5px] text-ink-muted hover:bg-hover hover:text-ink"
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
                  <path d="M20 7h-9M14 17H5" />
                  <circle cx="17" cy="17" r="3" />
                  <circle cx="7" cy="7" r="3" />
                </svg>
                Farm settings
              </Link>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex h-8 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 text-[12.5px] text-accent hover:bg-hover"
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
                Create farm
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FarmAvatar({
  farmId,
  name,
  size = "md",
}: {
  farmId: number;
  name: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center font-bold ${AVATARS[farmId % AVATARS.length]} ${
        size === "sm"
          ? "size-6 rounded-md text-[10.5px]"
          : "size-[30px] rounded-[7px] text-[11px]"
      }`}
    >
      {initials(name)}
    </span>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
