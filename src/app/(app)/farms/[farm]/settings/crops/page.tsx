import type { Metadata } from "next";
import { Suspense } from "react";

import { api, type CropUsages } from "@/lib/api";
import {
  currentFarm,
  farmCrops,
  type FarmParams,
  routeFarmId,
} from "@/lib/workspace";

import { CropCatalogue } from "./crop-catalogue";

export const metadata: Metadata = { title: "Crop types" };

export default function CropsSettingsPage({ params }: { params: FarmParams }) {
  return (
    <Suspense
      fallback={<p className="m-auto text-ink-subtle">Loading crop types…</p>}
    >
      <Catalogue params={params} />
    </Suspense>
  );
}

async function Catalogue({ params }: { params: FarmParams }) {
  const farmId = await routeFarmId(params);
  const { token, farm } = await currentFarm(farmId);
  const [crops, usage] = await Promise.all([
    farmCrops(farmId),
    api<CropUsages>(`/farms/${farm.id}/crop-usage`, { token }),
  ]);

  return <CropCatalogue farmId={farm.id} crops={crops} usage={usage} />;
}
