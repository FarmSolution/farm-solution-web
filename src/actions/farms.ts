"use server";

import { redirect } from "next/navigation";

import { api, ApiError, type Farm } from "@/lib/api";
import { sessionToken } from "@/lib/session";

export type FarmResult =
  { ok: true; farmId: number } | { ok: false; message: string };

/** Makes the farm the one the website opens by default, as the account's current farm. */
export async function switchFarm(farmId: number): Promise<FarmResult> {
  const token = await requireToken();

  try {
    await api("/me", {
      method: "PATCH",
      token,
      body: { current_farm_id: farmId },
    });
  } catch (error) {
    return failure(error);
  }
  return { ok: true, farmId };
}

export async function addFarm(name: string): Promise<FarmResult> {
  const token = await requireToken();
  if (!name.trim()) return { ok: false, message: "Give the farm a name." };

  let farm: Farm;
  try {
    farm = await api<Farm>("/farms", {
      method: "POST",
      token,
      body: { name: name.trim() },
    });
  } catch (error) {
    return failure(error);
  }
  return switchFarm(farm.id);
}

async function requireToken() {
  const token = await sessionToken();
  if (!token) redirect("/login");
  return token;
}

function failure(error: unknown): FarmResult {
  if (!(error instanceof ApiError)) throw error;
  if (error.status === 401) redirect("/login");
  return { ok: false, message: error.firstError() };
}
