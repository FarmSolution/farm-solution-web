import type { Metadata } from "next";
import { Suspense } from "react";

import { currentFarm, farmInvitations, farmMembers } from "@/lib/workspace";

import { UserDirectory } from "./user-directory";

export const metadata: Metadata = { title: "Users and operators" };

export default function UsersSettingsPage() {
  return (
    <Suspense
      fallback={<p className="m-auto text-ink-subtle">Loading users…</p>}
    >
      <Users />
    </Suspense>
  );
}

async function Users() {
  const [{ user, farm }, members, invitations] = await Promise.all([
    currentFarm(),
    farmMembers(),
    farmInvitations(),
  ]);
  const me = members.find((member) => member.user_id === user.id);

  return (
    <UserDirectory
      farm={{ id: farm.id, timezone: farm.timezone }}
      myRole={me?.role ?? "viewer"}
      myUserId={user.id}
      members={members}
      invitations={invitations}
    />
  );
}
