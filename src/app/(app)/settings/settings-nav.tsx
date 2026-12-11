"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SettingsNav({
  seasons,
  crops,
  users,
  machines,
}: {
  seasons: number;
  crops: number;
  users: number;
  machines: number;
}) {
  const pathname = usePathname();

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
        href="/settings/seasons"
        label="Seasons"
        count={seasons}
        current={pathname.startsWith("/settings/seasons")}
      />
      <NavLink
        href="/settings/users"
        label="Users and operators"
        count={users}
        current={pathname.startsWith("/settings/users")}
      />
      <p className="px-2 pt-3 pb-1.5 text-[11.5px] font-medium text-ink-subtle">
        Catalogues
      </p>
      <NavLink
        href="/settings/crops"
        label="Crop types"
        count={crops}
        current={pathname.startsWith("/settings/crops")}
      />
      <NavLink
        href="/settings/machinery"
        label="Machinery"
        count={machines}
        current={pathname.startsWith("/settings/machinery")}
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
