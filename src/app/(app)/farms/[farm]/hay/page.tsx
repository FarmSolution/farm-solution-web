import type { Metadata } from "next";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import {
  api,
  apiAll,
  type BaleStock,
  type Field,
  type HayOverview,
  type Season,
} from "@/lib/api";
import {
  currentFarm,
  farmMembers,
  type FarmParams,
  routeFarmId,
} from "@/lib/workspace";

import { todayIn } from "./hay-labels";
import { HayWorkspace, type SeasonWindow } from "./hay-workspace";

export const metadata: Metadata = { title: "Hay and forage" };

export default function HayPage({ params }: { params: FarmParams }) {
  return (
    <div className="flex h-screen flex-1 flex-col">
      <Suspense
        fallback={<p className="m-auto text-ink-subtle">Loading the hay…</p>}
      >
        <Hay params={params} />
      </Suspense>
    </div>
  );
}

async function Hay({ params }: { params: FarmParams }) {
  const farmId = await routeFarmId(params);
  const { user, token, farm, seasons, viewedSeason } =
    await currentFarm(farmId);
  const today = todayIn(farm.timezone);
  const season = seasonWindow(viewedSeason, today);

  const [overview, stock, fields, members] = await Promise.all([
    api<HayOverview>(
      `/farms/${farm.id}/hay-cuts?from=${season.from}&to=${season.to}`,
      { token },
    ),
    api<BaleStock>(`/farms/${farm.id}/bale-stock`, { token }),
    apiAll<Field>(`/farms/${farm.id}/fields`, token),
    farmMembers(farm.id),
  ]);
  const myRole =
    members.find((member) => member.user_id === user.id)?.role ?? "viewer";

  return (
    <AppShell
      farm={farm}
      seasons={seasons}
      viewedSeason={viewedSeason}
      user={{ name: user.name, email: user.email }}
      section="hay"
    >
      <HayWorkspace
        key={`${season.from}:${season.to}`}
        farm={farm}
        season={season}
        today={today}
        myRole={myRole}
        overview={overview}
        stock={stock}
        allFields={fields
          .filter((field) => field.status !== "retired")
          .map(({ id, name, area_hectares }) => ({ id, name, area_hectares }))}
      />
    </AppShell>
  );
}

/** The season picked in the header; without seasons, the calendar year. */
function seasonWindow(season: Season | null, today: string): SeasonWindow {
  if (season)
    return { name: season.name, from: season.starts_on, to: season.ends_on };
  const year = today.slice(0, 4);
  return { name: year, from: `${year}-01-01`, to: `${year}-12-31` };
}
