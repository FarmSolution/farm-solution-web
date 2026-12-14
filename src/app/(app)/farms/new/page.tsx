import type { Metadata } from "next";
import { Suspense } from "react";

import { currentUser } from "@/lib/session";

import { NoFarm } from "./no-farm";

export const metadata: Metadata = { title: "Set up your farm" };

export default function NewFarmPage() {
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Suspense>
        <SignedIn />
      </Suspense>
    </div>
  );
}

async function SignedIn() {
  await currentUser();
  return <NoFarm />;
}
