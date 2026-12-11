import type { Metadata } from "next";
import { cookies } from "next/headers";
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
import { viewedSeasonOf } from "@/lib/workspace";

import { MapWorkspace } from "./map-workspace";
import { TIMELINE_OPEN_COOKIE } from "./timeline-cookie";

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

  const [farm, fields, seasons, crops] = await Promise.all([
    api<Farm>(`/farms/${farmId}`, { token }),
    apiAll<Field>(`/farms/${farmId}/fields`, token),
    apiAll<Season>(`/farms/${farmId}/seasons`, token),
    apiAll<Crop>(`/farms/${farmId}/crops`, token),
  ]);
  const season = await viewedSeasonOf(seasons);
  const map = await api<FieldMap>(
    `/farms/${farmId}/fields.geojson${season ? `?season=${season.id}` : ""}`,
    { token },
  );
  const timelineOpen =
    (await cookies()).get(TIMELINE_OPEN_COOKIE)?.value === "1";
  const planted = new Map(
    map.features.map((feature) => [feature.id, feature.properties]),
  );

  return (
    <AppShell
      farm={farm.name}
      seasons={seasons}
      viewedSeason={season}
      user={{ name: user.name, email: user.email }}
      section="map"
    >
      <MapWorkspace
        farm={farm}
        seasons={seasons}
        season={season}
        crops={crops}
        timelineOpen={timelineOpen}
        fields={fields.map((field) => ({
          ...field,
          crop: planted.get(field.id)?.crop ?? null,
          crop_id: planted.get(field.id)?.crop_id ?? null,
        }))}
      />
    </AppShell>
  );
}
