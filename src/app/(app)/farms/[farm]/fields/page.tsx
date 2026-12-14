import type { Metadata } from "next";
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
import {
  routeFarmId,
  type FarmParams,
  viewedSeasonOf,
} from "@/lib/workspace";

import { FieldsWorkspace } from "./fields-workspace";

export const metadata: Metadata = { title: "Fields" };

export default function FieldsPage({ params }: { params: FarmParams }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Suspense
        fallback={
          <p className="m-auto text-ink-subtle">Loading your fields…</p>
        }
      >
        <Workspace params={params} />
      </Suspense>
    </div>
  );
}

async function Workspace({ params }: { params: FarmParams }) {
  const farmId = await routeFarmId(params);
  const { user, token } = await currentUser();
  const [farm, fields, seasons, farmCrops] = await Promise.all([
    api<Farm>(`/farms/${farmId}`, { token }),
    apiAll<Field>(`/farms/${farmId}/fields`, token),
    apiAll<Season>(`/farms/${farmId}/seasons`, token),
    apiAll<Crop>(`/farms/${farmId}/crops`, token),
  ]);
  const viewed = await viewedSeasonOf(seasons);
  const map = await api<FieldMap>(
    `/farms/${farmId}/fields.geojson${viewed ? `?season=${viewed.id}` : ""}`,
    { token },
  );
  const crops = new Map(
    map.features.map((feature) => [feature.id, feature.properties.crop]),
  );

  return (
    <AppShell
      farm={farm}
      seasons={seasons}
      viewedSeason={viewed}
      user={{ name: user.name, email: user.email }}
      section="fields"
    >
      <FieldsWorkspace
        farm={farm}
        seasons={seasons}
        crops={farmCrops}
        season={viewed}
        fields={fields.map((field) => ({
          ...field,
          crop: crops.get(field.id) ?? null,
        }))}
      />
    </AppShell>
  );
}
