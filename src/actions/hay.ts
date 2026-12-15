"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import {
  api,
  ApiError,
  type BaleMovement,
  type BaleStore,
  type Farm,
  type FieldErrors,
  type HayCut,
  type HayCutDetail,
  type HayProduct,
  type PlanPreview,
} from "@/lib/api";
import { sessionToken } from "@/lib/session";

export type HayResult<T = undefined> =
  | { ok: true; value: T }
  | { ok: false; message?: string; errors?: FieldErrors };

export type CutPlan = {
  field_id: number;
  product: HayProduct;
  starts_on: string;
  flexible_days: number;
  bale_store_id: number | null;
};

export type CutChanges = Partial<{
  product: HayProduct;
  starts_on: string;
  flexible_days: number;
  bale_store_id: number | null;
  bale_weight_kg: number | null;
  notes: string | null;
}>;

export type HayThresholds = Pick<
  Farm,
  | "rake_moisture"
  | "hay_bale_moisture"
  | "haylage_min_moisture"
  | "haylage_max_moisture"
>;

/** What planning a cut would create; nothing is saved. */
export async function previewPlan(
  farmId: number,
  fieldId: number,
  product: HayProduct,
  startsOn: string | null,
) {
  const query = new URLSearchParams({ field_id: String(fieldId), product });
  if (startsOn) query.set("starts_on", startsOn);
  return send<PlanPreview>(`/farms/${farmId}/hay-plan?${query}`, "GET");
}

export async function planCut(farmId: number, plan: CutPlan) {
  return send<HayCut>(`/farms/${farmId}/hay-cuts`, "POST", plan);
}

export async function cutDetail(farmId: number, cutId: number) {
  return send<HayCutDetail>(`/farms/${farmId}/hay-cuts/${cutId}`, "GET");
}

export async function changeCut(
  farmId: number,
  cutId: number,
  changes: CutChanges,
) {
  return send<HayCut>(`/farms/${farmId}/hay-cuts/${cutId}`, "PATCH", changes);
}

export async function deleteCut(farmId: number, cutId: number) {
  return send(`/farms/${farmId}/hay-cuts/${cutId}`, "DELETE");
}

export async function addStore(farmId: number, name: string) {
  return send<BaleStore>(`/farms/${farmId}/bale-stores`, "POST", { name });
}

export async function renameStore(
  farmId: number,
  storeId: number,
  name: string,
) {
  return send<BaleStore>(`/farms/${farmId}/bale-stores/${storeId}`, "PATCH", {
    name,
  });
}

export async function deleteStore(farmId: number, storeId: number) {
  return send(`/farms/${farmId}/bale-stores/${storeId}`, "DELETE");
}

export async function moveBales(
  farmId: number,
  movement: {
    kind: "fed" | "counted";
    bale_store_id: number;
    hay_cut_id: number | null;
    bales: number;
    notes: string | null;
  },
) {
  return send<BaleMovement>(
    `/farms/${farmId}/bale-movements`,
    "POST",
    movement,
  );
}

export async function saveThresholds(
  farmId: number,
  thresholds: HayThresholds,
) {
  return send<Farm>(`/farms/${farmId}`, "PATCH", thresholds);
}

async function send<T = undefined>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<HayResult<T>> {
  const token = await sessionToken();
  if (!token) redirect("/login");

  let value: T;
  try {
    value = await api<T>(path, { method, token, body });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 401) redirect("/login");
    return error.status === 422
      ? { ok: false, errors: error.errors, message: error.firstError() }
      : { ok: false, message: error.message };
  }
  if (method !== "GET") refresh();
  return { ok: true, value };
}
