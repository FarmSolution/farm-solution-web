"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import {
  api,
  ApiError,
  type Crop,
  type CropCategory,
  type FieldErrors,
  type GrowingSeason,
  type YieldUnit,
} from "@/lib/api";
import { sessionToken } from "@/lib/session";

export type CropInput = {
  name: string;
  local_name: string | null;
  code: string | null;
  category: CropCategory;
  growing_season: GrowingSeason | null;
  color: string | null;
  varieties: string[];
  seeding_rate: string | null;
  seeding_rate_unit: string | null;
  expected_yield: string | null;
  default_yield_unit: YieldUnit;
  sowing_window: string | null;
  harvest_window: string | null;
};

export type SaveCropResult =
  | { ok: true; crop: Crop }
  | { ok: false; message?: string; errors?: FieldErrors };

export async function saveCrop(
  farmId: number,
  cropId: number | null,
  input: CropInput,
): Promise<SaveCropResult> {
  const token = await requireToken();
  if (!input.name.trim())
    return {
      ok: false,
      errors: { name: ["Give the crop a name to save it."] },
    };

  const path = cropId
    ? `/farms/${farmId}/crops/${cropId}`
    : `/farms/${farmId}/crops`;
  try {
    const crop = await api<Crop>(path, {
      method: cropId ? "PATCH" : "POST",
      token,
      body: input,
    });
    refresh();
    return { ok: true, crop };
  } catch (error) {
    return failure(error);
  }
}

export async function setCropArchived(
  farmId: number,
  cropId: number,
  archived: boolean,
): Promise<SaveCropResult> {
  const token = await requireToken();
  try {
    const crop = await api<Crop>(`/farms/${farmId}/crops/${cropId}`, {
      method: "PATCH",
      token,
      body: { archived },
    });
    refresh();
    return { ok: true, crop };
  } catch (error) {
    return failure(error);
  }
}

async function requireToken() {
  const token = await sessionToken();
  if (!token) redirect("/login");
  return token;
}

function failure(error: unknown): SaveCropResult {
  if (!(error instanceof ApiError)) throw error;
  if (error.status === 401) redirect("/login");
  return error.status === 422
    ? { ok: false, message: error.firstError(), errors: error.errors }
    : { ok: false, message: error.message };
}
