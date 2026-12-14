import type { Metadata } from "next";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import {
  currentFarm,
  farmMachines,
  farmMembers,
  type FarmParams,
  routeFarmId,
} from "@/lib/workspace";

import { MachineFleet } from "./machine-fleet";

export const metadata: Metadata = { title: "Machinery" };

export default function MachineryPage({ params }: { params: FarmParams }) {
  return (
    <div className="flex h-screen flex-1 flex-col">
      <Suspense
        fallback={<p className="m-auto text-ink-subtle">Loading machinery…</p>}
      >
        <Machinery params={params} />
      </Suspense>
    </div>
  );
}

async function Machinery({ params }: { params: FarmParams }) {
  const farmId = await routeFarmId(params);
  const [{ user, farm, seasons, viewedSeason }, machines, members] =
    await Promise.all([currentFarm(farmId), farmMachines(farmId), farmMembers(farmId)]);
  const myRole =
    members.find((member) => member.user_id === user.id)?.role ?? "viewer";

  return (
    <AppShell
      farm={farm}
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
