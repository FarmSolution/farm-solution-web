import type { Metadata } from "next";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import {
  currentFarm,
  farmInvitations,
  farmMachines,
  farmMembers,
  type FarmParams,
  routeFarmId,
} from "@/lib/workspace";

import { UserDirectory } from "./user-directory";

export const metadata: Metadata = { title: "Users and operators" };

export default function UsersPage({ params }: { params: FarmParams }) {
  return (
    <div className="flex h-screen flex-1 flex-col">
      <Suspense
        fallback={<p className="m-auto text-ink-subtle">Loading users…</p>}
      >
        <Users params={params} />
      </Suspense>
    </div>
  );
}

async function Users({ params }: { params: FarmParams }) {
  const farmId = await routeFarmId(params);
  const [{ user, farm, seasons, viewedSeason }, members, invitations, machines] =
    await Promise.all([
      currentFarm(farmId),
      farmMembers(farmId),
      farmInvitations(farmId),
      farmMachines(farmId),
    ]);
  const me = members.find((member) => member.user_id === user.id);

  return (
    <AppShell
      farm={farm}
      seasons={seasons}
      viewedSeason={viewedSeason}
      user={{ name: user.name, email: user.email }}
      section="users"
    >
      <UserDirectory
        farm={{ id: farm.id, timezone: farm.timezone }}
        myRole={me?.role ?? "viewer"}
        myUserId={user.id}
        members={members}
        invitations={invitations}
        machines={machines.map((machine) => ({
          id: machine.id,
          name: machine.name,
          operatorIds: machine.operator_ids,
        }))}
      />
    </AppShell>
  );
}
