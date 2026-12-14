import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";

import {
  api,
  apiAll,
  ApiError,
  type Crop,
  type Farm,
  type FarmChoice,
  type Invitation,
  type MachineSummary,
  type Member,
  type Season,
} from "@/lib/api";
import { currentUser } from "@/lib/session";

/** The farms this account may open on the website, for the farm switcher. */
export const userFarms = cache(async () => {
  const { token } = await currentUser();
  return apiAll<FarmChoice>("/farms", token);
});

/**
 * The farm to open when a link names none: the account's current farm, or the first farm the
 * website may open when the current one no longer lets this account in on the website.
 */
export const defaultFarmId = cache(async () => {
  const [{ user }, farms] = await Promise.all([currentUser(), userFarms()]);
  return (
    farms.find((choice) => choice.farm_id === user.current_farm_id)?.farm_id ??
    farms[0]?.farm_id ??
    null
  );
});

export type FarmParams = Promise<{ farm: string }>;

/** The farm a page's URL names; not found unless this account may open it on the website. */
export async function routeFarmId(params: FarmParams) {
  const farmId = Number((await params).farm);
  const farms = await userFarms();
  if (!farms.some((choice) => choice.farm_id === farmId)) notFound();
  return farmId;
}

/** The farm a page shows and its seasons. */
export const currentFarm = cache(async (farmId: number) => {
  const { user, token } = await currentUser();
  const [farm, seasons] = await Promise.all([
    api<Farm>(`/farms/${farmId}`, { token }),
    apiAll<Season>(`/farms/${farmId}/seasons`, token),
  ]);
  const activeSeason =
    seasons.find((season) => season.status === "active") ?? null;
  const viewedSeason = await viewedSeasonOf(seasons);
  return { user, token, farm, seasons, activeSeason, viewedSeason };
});

export const VIEWED_SEASON_COOKIE = "viewed_season";

/**
 * The season the pages show: the one picked in the header's switcher, so a planned or closed
 * season can be compared with the current one. Falls back to the active season, then the latest.
 */
export async function viewedSeasonOf(
  seasons: Season[],
): Promise<Season | null> {
  const picked = Number((await cookies()).get(VIEWED_SEASON_COOKIE)?.value);
  return (
    seasons.find((season) => season.id === picked) ??
    seasons.find((season) => season.status === "active") ??
    [...seasons].sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] ??
    null
  );
}

export const farmCrops = cache(async (farmId: number) => {
  const { token, farm } = await currentFarm(farmId);
  return apiAll<Crop>(`/farms/${farm.id}/crops`, token);
});

export const farmMembers = cache(async (farmId: number) => {
  const { token, farm } = await currentFarm(farmId);
  return apiAll<Member>(`/farms/${farm.id}/members`, token);
});

/** Pending invitations; only managers and owners may see them. */
export const farmInvitations = cache(async (farmId: number) => {
  const { token, farm } = await currentFarm(farmId);
  try {
    return await api<Invitation[]>(`/farms/${farm.id}/invitations`, { token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return [];
    throw error;
  }
});

/** The farm's machines, with work totals for the season the pages show. */
export const farmMachines = cache(async (farmId: number) => {
  const { token, farm, viewedSeason } = await currentFarm(farmId);
  const season = viewedSeason ? `?season_id=${viewedSeason.id}` : "";
  return api<MachineSummary[]>(`/farms/${farm.id}/machines${season}`, {
    token,
  });
});
