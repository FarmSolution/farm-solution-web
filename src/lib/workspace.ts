import { redirect } from "next/navigation";
import { cache } from "react";

import { api, apiAll, type Crop, type Farm, type Season } from "@/lib/api";
import { currentUser } from "@/lib/session";

/** The signed-in user's current farm and its seasons, for pages that need a farm to exist. */
export const currentFarm = cache(async () => {
  const { user, token } = await currentUser();
  if (!user.current_farm_id) redirect("/fields");

  const [farm, seasons] = await Promise.all([
    api<Farm>(`/farms/${user.current_farm_id}`, { token }),
    apiAll<Season>(`/farms/${user.current_farm_id}/seasons`, token),
  ]);
  const activeSeason = seasons.find((season) => season.status === "active") ?? null;
  return { user, token, farm, seasons, activeSeason };
});

export const farmCrops = cache(async () => {
  const { token, farm } = await currentFarm();
  return apiAll<Crop>(`/farms/${farm.id}/crops`, token);
});
