import type { Metadata } from "next";
import { Suspense } from "react";

import { api, type SeasonUsage } from "@/lib/api";
import { currentFarm } from "@/lib/workspace";

import { SeasonList } from "./season-list";

export const metadata: Metadata = { title: "Seasons" };

export default function SeasonsSettingsPage() {
  return (
    <Suspense
      fallback={<p className="m-auto text-ink-subtle">Loading seasons…</p>}
    >
      <Seasons />
    </Suspense>
  );
}

async function Seasons() {
  const { token, farm, seasons } = await currentFarm();
  const usage = await api<SeasonUsage[]>(`/farms/${farm.id}/season-usage`, {
    token,
  });

  return <SeasonList farmId={farm.id} seasons={seasons} usage={usage} />;
}
