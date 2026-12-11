"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { api, ApiError, type FieldSeasonRow } from "@/lib/api";
import { sessionToken } from "@/lib/session";

/** Leave `variety` out to keep the field's variety; `null` clears it. */
export type PlannedCrop = {
  field_id: number;
  crop_id: number | null;
  variety?: string | null;
};

export type SaveCropPlanResult =
  { ok: true; rows: FieldSeasonRow[] } | { ok: false; message: string };

/** Sets the crop of each listed field in the season; fields left out keep theirs. */
export async function saveCropPlan(
  farmId: number,
  seasonId: number,
  fields: PlannedCrop[],
): Promise<SaveCropPlanResult> {
  const token = await sessionToken();
  if (!token) redirect("/login");
  try {
    const rows = await api<FieldSeasonRow[]>(
      `/farms/${farmId}/seasons/${seasonId}/crop-plan`,
      {
        method: "PUT",
        token,
        body: { fields },
      },
    );
    // The map, the fields table and the legend colour fields by this plan.
    refresh();
    return { ok: true, rows };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 401) redirect("/login");
    const first = Object.values(error.errors ?? {})[0]?.[0];
    return {
      ok: false,
      message: first ?? error.message ?? "The crop plan couldn't be saved.",
    };
  }
}
