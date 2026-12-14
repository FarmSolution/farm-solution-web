"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useFarmHref } from "@/lib/use-farm-href";

export function SettingsNav({
  seasons,
  crops,
}: {
  seasons: number;
  crops: number;
}) {
  const pathname = usePathname();
  const href = useFarmHref();

  return (
    <aside
      aria-label="Settings sections"
      className="flex w-[220px] flex-none flex-col gap-0.5 border-r border-line bg-raised px-2 py-3.5"
    >
      <h2 className="px-2 pb-2.5 text-sm font-semibold">Settings</h2>
      <p className="px-2 py-1.5 text-[11.5px] font-medium text-ink-subtle">
        Farm
      </p>
      <NavLink
        href={href("/settings/seasons")}
        label="Seasons"
        count={seasons}
        current={pathname.startsWith(href("/settings/seasons"))}
      />
      <p className="px-2 pt-3 pb-1.5 text-[11.5px] font-medium text-ink-subtle">
        Catalogues
      </p>
      <NavLink
        href={href("/settings/crops")}
        label="Crop types"
        count={crops}
        current={pathname.startsWith(href("/settings/crops"))}
      />
    </aside>
  );
}

function NavLink({
  href,
  label,
  count,
  current,
}: {
  href: string;
  label: string;
  count: number;
  current: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`flex h-[30px] items-center rounded-md px-2 ${
        current
          ? "bg-accent-soft font-medium text-accent-soft-ink"
          : "text-ink-muted hover:bg-track hover:text-ink"
      }`}
    >
      {label}
      <span className="flex-1" />
      <span className="text-xs font-normal tabular-nums">{count}</span>
    </Link>
  );
}
