import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import {
  api,
  apiAll,
  ApiError,
  type Crop,
  type Farm,
  type Invitation,
  type MachineSummary,
  type Member,
  type Season,
} from "@/lib/api";
import { currentUser } from "@/lib/session";

/** The signed-in user's current farm and its seasons, for pages that need a farm to exist. */
export const currentFarm = cache(async () => {
  const { user, token } = await currentUser();
  if (!user.current_farm_id) redirect("/fields");

  const [farm, seasons] = await Promise.all([
    api<Farm>(`/farms/${user.current_farm_id}`, { token }),
    apiAll<Season>(`/farms/${user.current_farm_id}/seasons`, token),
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

export const farmCrops = cache(async () => {
  const { token, farm } = await currentFarm();
  return apiAll<Crop>(`/farms/${farm.id}/crops`, token);
});

export const farmMembers = cache(async () => {
  const { token, farm } = await currentFarm();
  return apiAll<Member>(`/farms/${farm.id}/members`, token);
});

/** Pending invitations; only managers and owners may see them. */
export const farmInvitations = cache(async () => {
  const { token, farm } = await currentFarm();
  try {
    return await api<Invitation[]>(`/farms/${farm.id}/invitations`, { token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return [];
    throw error;
  }
});

/** The farm's machines, with work totals for the season the pages show. */
export const farmMachines = cache(async () => {
  const { token, farm, viewedSeason } = await currentFarm();
  const season = viewedSeason ? `?season_id=${viewedSeason.id}` : "";
  return api<MachineSummary[]>(`/farms/${farm.id}/machines${season}`, {
    token,
  });
});
