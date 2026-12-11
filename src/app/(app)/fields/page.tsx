import type { Metadata } from "next";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import { api, apiAll, type Crop, type Farm, type Field, type FieldMap, type Season } from "@/lib/api";
import { currentUser } from "@/lib/session";

import { FieldsWorkspace } from "./fields-workspace";
import { NoFarm } from "./no-farm";

export const metadata: Metadata = { title: "Fields" };

export default function FieldsPage() {
  return (
    <div className="theme-light flex min-h-screen flex-1 flex-col">
      <Suspense fallback={<p className="m-auto text-ink-subtle">Loading your fields…</p>}>
        <Workspace />
      </Suspense>
    </div>
  );
}

async function Workspace() {
  const { user, token } = await currentUser();
  const farmId = user.current_farm_id;
  if (!farmId) return <NoFarm />;

  const [farm, fields, map, seasons, farmCrops] = await Promise.all([
    api<Farm>(`/farms/${farmId}`, { token }),
    apiAll<Field>(`/farms/${farmId}/fields`, token),
    api<FieldMap>(`/farms/${farmId}/fields.geojson`, { token }),
    apiAll<Season>(`/farms/${farmId}/seasons`, token),
    apiAll<Crop>(`/farms/${farmId}/crops`, token),
  ]);
  const crops = new Map(map.features.map((feature) => [feature.id, feature.properties.crop]));

  const season = seasons.find((season) => season.status === "active")?.name ?? null;

  return (
    <AppShell farm={farm.name} season={season} user={{ name: user.name, email: user.email }} section="fields">
      <FieldsWorkspace
        farm={farm}
        seasons={seasons}
        crops={farmCrops}
        season={season}
        fields={fields.map((field) => ({ ...field, crop: crops.get(field.id) ?? null }))}
      />
    </AppShell>
  );
}
