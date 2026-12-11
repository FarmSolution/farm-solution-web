import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/app/app-shell";
import {
  currentFarm,
  farmCrops,
  farmInvitations,
  farmMachines,
  farmMembers,
} from "@/lib/workspace";

import { SettingsNav } from "./settings-nav";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={<p className="m-auto p-6 text-ink-subtle">Loading settings…</p>}
    >
      <SettingsFrame>{children}</SettingsFrame>
    </Suspense>
  );
}

async function SettingsFrame({ children }: { children: ReactNode }) {
  const [
    { user, farm, seasons, viewedSeason },
    crops,
    members,
    invitations,
    machines,
  ] = await Promise.all([
    currentFarm(),
    farmCrops(),
    farmMembers(),
    farmInvitations(),
    farmMachines(),
  ]);

  return (
    <AppShell
      farm={farm.name}
      seasons={seasons}
      viewedSeason={viewedSeason}
      user={{ name: user.name, email: user.email }}
      section="settings"
    >
      <SettingsNav
        seasons={seasons.length}
        crops={crops.filter((crop) => !crop.archived).length}
        machines={machines.length}
        users={
          members.filter((member) => !member.deactivated_at).length +
          invitations.length
        }
      />
      {children}
    </AppShell>
  );
}
