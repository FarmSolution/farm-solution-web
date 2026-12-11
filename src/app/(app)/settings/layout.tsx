import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/app/app-shell";
import { currentFarm, farmCrops } from "@/lib/workspace";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="m-auto p-6 text-ink-subtle">Loading settings…</p>}>
      <SettingsFrame>{children}</SettingsFrame>
    </Suspense>
  );
}

async function SettingsFrame({ children }: { children: ReactNode }) {
  const [{ user, farm, activeSeason }, crops] = await Promise.all([currentFarm(), farmCrops()]);

  return (
    <AppShell farm={farm.name} season={activeSeason?.name ?? null} user={{ name: user.name, email: user.email }} section="settings">
      <aside aria-label="Settings sections" className="flex w-[220px] flex-none flex-col gap-0.5 border-r border-line bg-raised px-2 py-3.5">
        <h2 className="px-2 pb-2.5 text-sm font-semibold">Settings</h2>
        <p className="px-2 pt-1.5 pb-1.5 text-[11.5px] font-medium text-ink-subtle">Catalogues</p>
        <Link
          href="/settings/crops"
          aria-current="page"
          className="flex h-[30px] items-center rounded-md bg-accent-soft px-2 font-medium text-accent-soft-ink"
        >
          Crop types
          <span className="flex-1" />
          <span className="text-xs font-normal tabular-nums">{crops.filter((crop) => !crop.archived).length}</span>
        </Link>
      </aside>
      {children}
    </AppShell>
  );
}
