import Link from "next/link";
import type { ReactNode } from "react";

import { logout } from "@/actions/auth";
import { FarmSwitcher } from "@/components/app/farm-switcher";
import { SeasonSwitcher } from "@/components/app/season-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import type { Season } from "@/lib/api";
import { farmHref } from "@/lib/farm-href";
import { userFarms } from "@/lib/workspace";

type Section =
  | "map"
  | "fields"
  | "plan"
  | "hay"
  | "machinery"
  | "days"
  | "users"
  | "settings";

const SECTION_LABELS: Record<Section, string> = {
  map: "Map",
  fields: "Fields",
  plan: "Crop plan",
  hay: "Hay and forage",
  machinery: "Machinery",
  days: "Operator days",
  users: "Users and operators",
  settings: "Settings",
};

const NAV: {
  section: Section;
  href: string;
  label: string;
  icon: ReactNode;
}[] = [
  {
    section: "map",
    href: "/map",
    label: "Map",
    icon: (
      <>
        <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
        <circle cx="12" cy="9.5" r="2.5" />
      </>
    ),
  },
  {
    section: "fields",
    href: "/fields",
    label: "Fields",
    icon: (
      <>
        <path d="M3 7 9 4l12 3v13l-12-3-6 3z" />
        <path d="M9 4v13M3 13.5l6-2 12 3" />
      </>
    ),
  },
  {
    section: "plan",
    href: "/crop-plan",
    label: "Crop plan",
    icon: (
      <>
        <path d="M12 21V11" />
        <path d="M12 11c0-4 3-7 7-7 0 4-3 7-7 7Z" />
        <path d="M12 14c0-3-2.5-5.5-6-5.5 0 3 2.5 5.5 6 5.5Z" />
      </>
    ),
  },
  {
    section: "hay",
    href: "/hay",
    label: "Hay and forage",
    icon: <path d="M4 8h16v10H4zM4 13h16M9 8v10M15 8v10" />,
  },
  {
    section: "machinery",
    href: "/machinery",
    label: "Machinery",
    icon: (
      <>
        <path d="M4 15V9h7l2 4h5a2 2 0 0 1 2 2v1" />
        <path d="M6 9V6h4l1 3" />
        <circle cx="7.5" cy="17" r="3" />
        <circle cx="17.5" cy="17.5" r="2" />
      </>
    ),
  },
  {
    section: "days",
    href: "/operator-days",
    label: "Operator days",
    icon: (
      <>
        <circle cx="6" cy="19" r="2" />
        <circle cx="18" cy="5" r="2" />
        <path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16" />
      </>
    ),
  },
  {
    section: "users",
    href: "/users",
    label: "Users and operators",
    icon: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
        <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8" />
        <path d="M18.5 14.3A6.5 6.5 0 0 1 21.5 20" />
      </>
    ),
  },
];

const SETTINGS_ICON = (
  <>
    <path d="M20 7h-9M14 17H5" />
    <circle cx="17" cy="17" r="3" />
    <circle cx="7" cy="7" r="3" />
  </>
);

export async function AppShell({
  farm,
  seasons,
  viewedSeason,
  user,
  section,
  children,
}: {
  farm: { id: number; name: string };
  seasons: Season[];
  /** The season the page shows, picked in the switcher; see `viewedSeasonOf`. */
  viewedSeason: Season | null;
  user: { name: string; email: string };
  section: Section;
  children: ReactNode;
}) {
  const farms = await userFarms();

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="flex h-11 flex-none items-center gap-3 border-b border-line pr-3 pl-2">
        <span className="flex size-9 items-center justify-center text-accent">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 20 9.5 4h5L21 20" />
            <path d="M6.2 12h11.6" />
            <path d="M12 4v16" />
          </svg>
        </span>
        <FarmSwitcher
          current={{ id: farm.id, name: farm.name }}
          farms={farms}
        />
        <SeasonSwitcher seasons={seasons} viewed={viewedSeason} />
        <span className="text-line-strong">/</span>
        <span className="text-ink-muted">{SECTION_LABELS[section]}</span>
        <span className="flex-1" />
        <ThemeSwitcher />
        <span
          title={`${user.name} · ${user.email}`}
          className="flex size-7 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent-soft-ink"
        >
          {initials(user.name)}
        </span>
        <form action={logout}>
          <button
            type="submit"
            className="h-7 cursor-pointer rounded-md px-2 text-xs text-ink-muted hover:bg-neutral-soft"
          >
            Sign out
          </button>
        </form>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Main"
          className="flex w-[52px] flex-none flex-col items-center gap-1 border-r border-line py-2"
        >
          {NAV.map((item) => (
            <RailLink
              key={item.section}
              href={farmHref(farm.id, item.href)}
              label={item.label}
              current={section === item.section}
            >
              {item.icon}
            </RailLink>
          ))}
          <span className="flex-1" />
          <RailLink
            href={farmHref(farm.id, "/settings")}
            label="Settings"
            current={section === "settings"}
          >
            {SETTINGS_ICON}
          </RailLink>
        </nav>
        {children}
      </div>
    </div>
  );
}

function RailLink({
  href,
  label,
  current,
  children,
}: {
  href: string;
  label: string;
  current: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      aria-current={current ? "page" : undefined}
      className={`flex size-9 items-center justify-center rounded-lg ${
        current
          ? "bg-accent-soft text-accent"
          : "text-ink-subtle hover:bg-neutral-soft hover:text-ink"
      }`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    </Link>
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
