import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/app/app-shell";
import {
  currentFarm,
  farmCrops,
  type FarmParams,
  routeFarmId,
} from "@/lib/workspace";

import { SettingsNav } from "./settings-nav";

export default function SettingsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: FarmParams;
}) {
  return (
    <Suspense
      fallback={<p className="m-auto p-6 text-ink-subtle">Loading settings…</p>}
    >
      <SettingsFrame params={params}>{children}</SettingsFrame>
    </Suspense>
  );
}

async function SettingsFrame({
  children,
  params,
}: {
  children: ReactNode;
  params: FarmParams;
}) {
  const farmId = await routeFarmId(params);
  const [{ user, farm, seasons, viewedSeason }, crops] = await Promise.all([
    currentFarm(farmId),
    farmCrops(farmId),
  ]);

  return (
    <AppShell
      farm={farm}
      seasons={seasons}
      viewedSeason={viewedSeason}
      user={{ name: user.name, email: user.email }}
      section="settings"
    >
      <SettingsNav
        seasons={seasons.length}
        crops={crops.filter((crop) => !crop.archived).length}
      />
      {children}
    </AppShell>
  );
}
