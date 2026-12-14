import type { Metadata } from "next";
import { Suspense } from "react";

import { AppShell } from "@/components/app/app-shell";
import {
  api,
  apiAll,
  ApiError,
  type DayOverview,
  type Field,
  type FieldEvent,
} from "@/lib/api";
import {
  currentFarm,
  farmMachines,
  type FarmParams,
  routeFarmId,
} from "@/lib/workspace";

import { today } from "./day-view";
import { OperatorDays } from "./operator-days";

export const metadata: Metadata = { title: "Operator days" };

type DayParams = Promise<{ day?: string | string[] }>;

export default function OperatorDaysPage({
  params,
  searchParams,
}: {
  params: FarmParams;
  searchParams: DayParams;
}) {
  return (
    <div className="flex h-screen flex-1 flex-col">
      <Suspense
        fallback={<p className="m-auto text-ink-subtle">Loading the days…</p>}
      >
        <Days params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Days({
  params,
  searchParams,
}: {
  params: FarmParams;
  searchParams: DayParams;
}) {
  const farmId = await routeFarmId(params);
  const { user, token, farm, seasons, viewedSeason } = await currentFarm(farmId);
  const latest = today(farm.timezone);
  const asked = (await searchParams).day;
  const day =
    typeof asked === "string" && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= latest
      ? asked
      : latest;

  const shell = {
    farm,
    seasons,
    viewedSeason,
    user: { name: user.name, email: user.email },
    section: "days" as const,
  };

  let overview: DayOverview;
  try {
    overview = await api<DayOverview>(
      `/farms/${farm.id}/operator-days?day=${day}`,
      { token },
    );
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 403) throw error;
    return (
      <AppShell {...shell}>
        <p className="m-auto max-w-sm text-center text-ink-subtle">
          Only farm managers and owners can see the operators&rsquo; days.
        </p>
      </AppShell>
    );
  }

  const [fields, machines, events] = await Promise.all([
    apiAll<Field>(`/farms/${farm.id}/fields`, token),
    farmMachines(farm.id),
    api<FieldEvent[]>(`/farms/${farm.id}/events?from=${day}&to=${day}`, {
      token,
    }),
  ]);

  return (
    <AppShell {...shell}>
      <OperatorDays
        key={day}
        farm={{ id: farm.id, timezone: farm.timezone }}
        day={day}
        isToday={day === latest}
        operators={overview.operators}
        fields={fields}
        machines={machines.map(({ id, name }) => ({ id, name }))}
        events={events}
      />
    </AppShell>
  );
}
