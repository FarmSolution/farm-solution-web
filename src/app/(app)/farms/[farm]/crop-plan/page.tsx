import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import { farmHref } from "@/lib/farm-href";
import {
  api,
  apiAll,
  type Field,
  type FieldSeasonRow,
  type FieldYields,
} from "@/lib/api";
import {
  currentFarm,
  farmCrops,
  type FarmParams,
  routeFarmId,
} from "@/lib/workspace";

import { CropPlanner } from "./crop-planner";

export const metadata: Metadata = { title: "Crop rotation" };

const HISTORY_SEASONS = 4;

export default function CropPlanPage({ params }: { params: FarmParams }) {
  return (
    <div className="flex h-screen flex-1 flex-col">
      <Suspense
        fallback={
          <p className="m-auto text-ink-subtle">Loading the crop rotation…</p>
        }
      >
        <Planner params={params} />
      </Suspense>
    </div>
  );
}

async function Planner({ params }: { params: FarmParams }) {
  const farmId = await routeFarmId(params);
  const [{ user, token, farm, seasons, viewedSeason }, crops] =
    await Promise.all([currentFarm(farmId), farmCrops(farmId)]);
  // The seasons before the one being planned, oldest first: the rotation the plan is checked against.
  const earlier = viewedSeason
    ? seasons
        .filter((season) => season.starts_on < viewedSeason.starts_on)
        .sort((a, b) => a.starts_on.localeCompare(b.starts_on))
        .slice(-HISTORY_SEASONS)
    : [];
  const plan = (seasonId: number) =>
    api<FieldSeasonRow[]>(`/farms/${farm.id}/seasons/${seasonId}/crop-plan`, {
      token,
    });
  const [fields, rows, history] = await Promise.all([
    apiAll<Field>(`/farms/${farm.id}/fields`, token),
    viewedSeason ? plan(viewedSeason.id) : Promise.resolve([]),
    Promise.all(
      earlier.map(async (season) => {
        const [seasonRows, yields] = await Promise.all([
          plan(season.id),
          api<FieldYields[]>(`/farms/${farm.id}/seasons/${season.id}/yields`, {
            token,
          }),
        ]);
        return { season, rows: seasonRows, yields };
      }),
    ),
  ]);

  return (
    <AppShell
      farm={farm}
      seasons={seasons}
      viewedSeason={viewedSeason}
      user={{ name: user.name, email: user.email }}
      section="plan"
    >
      {viewedSeason ? (
        <CropPlanner
          // A fresh draft for every season and every saved plan.
          key={`${viewedSeason.id}:${rows.map((row) => `${row.field_id}.${row.crop_id}.${row.variety}`).join(",")}`}
          farmId={farm.id}
          season={viewedSeason}
          fields={fields.filter((field) => field.status !== "retired")}
          crops={crops}
          rows={rows}
          history={history}
        />
      ) : (
        <div className="m-auto flex max-w-sm flex-col items-center gap-2 p-8 text-center">
          <p className="text-[15px] font-semibold">No seasons yet</p>
          <p className="text-[12.5px] text-ink-subtle">
            Crops are planned per season. Add the season you are planning first.
          </p>
          <Link
            href={farmHref(farm.id, "/settings/seasons")}
            className="mt-2 h-8 rounded-md bg-accent px-3 leading-8 font-semibold text-on-accent hover:bg-accent-hover"
          >
            Add a season
          </Link>
        </div>
      )}
    </AppShell>
  );
}
