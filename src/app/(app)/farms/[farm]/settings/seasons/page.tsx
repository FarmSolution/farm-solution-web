import type { Metadata } from "next";
import { Suspense } from "react";

import { api, type SeasonUsage } from "@/lib/api";
import {
  currentFarm,
  type FarmParams,
  routeFarmId,
} from "@/lib/workspace";

import { SeasonList } from "./season-list";

export const metadata: Metadata = { title: "Seasons" };

export default function SeasonsSettingsPage({ params }: { params: FarmParams }) {
  return (
    <Suspense
      fallback={<p className="m-auto text-ink-subtle">Loading seasons…</p>}
    >
      <Seasons params={params} />
    </Suspense>
  );
}

async function Seasons({ params }: { params: FarmParams }) {
  const farmId = await routeFarmId(params);
  const { token, farm, seasons } = await currentFarm(farmId);
  const usage = await api<SeasonUsage[]>(`/farms/${farm.id}/season-usage`, {
    token,
  });

  return <SeasonList farmId={farm.id} seasons={seasons} usage={usage} />;
}
