"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { api, ApiError, type FieldErrors, type Season, type SeasonStatus } from "@/lib/api";
import { sessionToken } from "@/lib/session";

export type SeasonInput = {
  name: string;
  starts_on: string;
  ends_on: string;
  status: SeasonStatus;
  notes: string | null;
};

export type SaveSeasonResult = { ok: true; season: Season } | { ok: false; message?: string; errors?: FieldErrors };

export async function saveSeason(farmId: number, seasonId: number | null, input: SeasonInput): Promise<SaveSeasonResult> {
  const token = await requireToken();

  const errors: FieldErrors = {};
  if (!input.name.trim()) errors.name = ["Give the season a name."];
  if (!input.starts_on) errors.starts_on = ["Choose the day the season starts."];
  if (!input.ends_on) errors.ends_on = ["Choose the day the season ends."];
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const path = seasonId ? `/farms/${farmId}/seasons/${seasonId}` : `/farms/${farmId}/seasons`;
  try {
    const season = await api<Season>(path, {
      method: seasonId ? "PATCH" : "POST",
      token,
      body: { ...input, name: input.name.trim() },
    });
    refresh();
    return { ok: true, season };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteSeason(farmId: number, seasonId: number): Promise<SaveSeasonResult | undefined> {
  const token = await requireToken();
  try {
    await api(`/farms/${farmId}/seasons/${seasonId}`, { method: "DELETE", token });
  } catch (error) {
    return failure(error);
  }
  refresh();
}

async function requireToken() {
  const token = await sessionToken();
  if (!token) redirect("/login");
  return token;
}

function failure(error: unknown): SaveSeasonResult {
  if (!(error instanceof ApiError)) throw error;
  if (error.status === 401) redirect("/login");
  return error.status === 422 ? { ok: false, errors: error.errors } : { ok: false, message: error.message };
}
