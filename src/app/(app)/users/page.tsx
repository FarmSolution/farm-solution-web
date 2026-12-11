import type { Metadata } from "next";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import {
  currentFarm,
  farmInvitations,
  farmMachines,
  farmMembers,
} from "@/lib/workspace";

import { UserDirectory } from "./user-directory";

export const metadata: Metadata = { title: "Users and operators" };

export default function UsersPage() {
  return (
    <div className="flex h-screen flex-1 flex-col">
      <Suspense
        fallback={<p className="m-auto text-ink-subtle">Loading users…</p>}
      >
        <Users />
      </Suspense>
    </div>
  );
}

async function Users() {
  const [{ user, farm, seasons, viewedSeason }, members, invitations, machines] =
    await Promise.all([
      currentFarm(),
      farmMembers(),
      farmInvitations(),
      farmMachines(),
    ]);
  const me = members.find((member) => member.user_id === user.id);

  return (
    <AppShell
      farm={farm.name}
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
