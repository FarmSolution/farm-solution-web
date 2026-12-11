import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import {
  api,
  apiAll,
  type Crop,
  type Farm,
  type Field,
  type FieldMap,
  type Season,
} from "@/lib/api";
import { currentUser } from "@/lib/session";

import { MapWorkspace } from "./map-workspace";

export const metadata: Metadata = { title: "Map" };

export default function MapPage() {
  return (
    <div className="flex h-screen flex-1 flex-col">
      <Suspense
        fallback={<p className="m-auto text-ink-subtle">Loading the map…</p>}
      >
        <Workspace />
      </Suspense>
    </div>
  );
}

async function Workspace() {
  const { user, token } = await currentUser();
  const farmId = user.current_farm_id;
  // The fields page walks a new user through creating their farm.
  if (!farmId) redirect("/fields");

  const [farm, fields, map, seasons, crops] = await Promise.all([
    api<Farm>(`/farms/${farmId}`, { token }),
    apiAll<Field>(`/farms/${farmId}/fields`, token),
    api<FieldMap>(`/farms/${farmId}/fields.geojson`, { token }),
    apiAll<Season>(`/farms/${farmId}/seasons`, token),
    apiAll<Crop>(`/farms/${farmId}/crops`, token),
  ]);
  const planted = new Map(
    map.features.map((feature) => [feature.id, feature.properties]),
  );
  const activeSeason =
    seasons.find((season) => season.status === "active") ?? null;

  return (
    <AppShell
      farm={farm.name}
      season={activeSeason?.name ?? null}
      user={{ name: user.name, email: user.email }}
      section="map"
    >
      <MapWorkspace
        farm={farm}
        seasons={seasons}
        activeSeason={activeSeason}
        crops={crops}
        fields={fields.map((field) => ({
          ...field,
          crop: planted.get(field.id)?.crop ?? null,
          crop_id: planted.get(field.id)?.crop_id ?? null,
        }))}
      />
    </AppShell>
  );
}
