import type { Metadata } from "next";
import { Suspense } from "react";

import { api, type CropUsages } from "@/lib/api";
import { currentFarm, farmCrops } from "@/lib/workspace";

import { CropCatalogue } from "./crop-catalogue";

export const metadata: Metadata = { title: "Crop types" };

export default function CropsSettingsPage() {
  return (
    <Suspense
      fallback={<p className="m-auto text-ink-subtle">Loading crop types…</p>}
    >
      <Catalogue />
    </Suspense>
  );
}

async function Catalogue() {
  const { token, farm } = await currentFarm();
  const [crops, usage] = await Promise.all([
    farmCrops(),
    api<CropUsages>(`/farms/${farm.id}/crop-usage`, { token }),
  ]);

  return <CropCatalogue farmId={farm.id} crops={crops} usage={usage} />;
}
