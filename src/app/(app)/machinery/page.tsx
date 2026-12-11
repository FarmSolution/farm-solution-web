import type { Metadata } from "next";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import { currentFarm, farmMachines, farmMembers } from "@/lib/workspace";

import { MachineFleet } from "./machine-fleet";

export const metadata: Metadata = { title: "Machinery" };

export default function MachineryPage() {
  return (
    <div className="flex h-screen flex-1 flex-col">
      <Suspense
        fallback={<p className="m-auto text-ink-subtle">Loading machinery…</p>}
      >
        <Machinery />
      </Suspense>
    </div>
  );
}

async function Machinery() {
  const [{ user, farm, seasons, viewedSeason }, machines, members] =
    await Promise.all([currentFarm(), farmMachines(), farmMembers()]);
  const myRole =
    members.find((member) => member.user_id === user.id)?.role ?? "viewer";

  return (
    <AppShell
      farm={farm.name}
      seasons={seasons}
      viewedSeason={viewedSeason}
      user={{ name: user.name, email: user.email }}
      section="machinery"
    >
      <MachineFleet
        farm={{ id: farm.id, timezone: farm.timezone }}
        seasonName={viewedSeason?.name ?? null}
        myRole={myRole}
        machines={machines}
        people={members
          .filter((member) => !member.deactivated_at)
          .map((member) => ({ id: member.user_id, name: member.user.name }))}
      />
    </AppShell>
  );
}
