"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { api, ApiError, type Boundary, type Farm, type Field, type FieldErrors, type FieldStatus, type Metadata } from "@/lib/api";
import { sessionToken } from "@/lib/session";

export type FieldInput = {
  name: string;
  code: string | null;
  notes: string | null;
  status: FieldStatus;
  color: string | null;
  boundary: Boundary | null;
  metadata: Metadata;
};

export type SaveFieldResult =
  | { ok: true; field: Field }
  | { ok: false; message?: string; errors?: FieldErrors };

export async function saveField(farmId: number, fieldId: number | null, input: FieldInput): Promise<SaveFieldResult> {
  const token = await requireToken();

  const errors: FieldErrors = {};
  if (!input.name.trim()) errors.name = ["Give the field a name."];
  if (!input.boundary) errors.boundary = ["Draw the field's boundary on the map."];
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const path = fieldId ? `/farms/${farmId}/fields/${fieldId}` : `/farms/${farmId}/fields`;
  try {
    const field = await api<Field>(path, {
      method: fieldId ? "PATCH" : "POST",
      token,
      body: { ...input, name: input.name.trim() },
    });
    refresh();
    return { ok: true, field };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteField(farmId: number, fieldId: number): Promise<SaveFieldResult | undefined> {
  const token = await requireToken();
  try {
    await api(`/farms/${farmId}/fields/${fieldId}`, { method: "DELETE", token });
  } catch (error) {
    return failure(error);
  }
  refresh();
}

export type CommitImportResult = { ok: true; count: number } | { ok: false; message: string };

export async function commitImport(
  farmId: number,
  importId: number,
  nameTemplate: string | null,
  codeTemplate: string | null,
): Promise<CommitImportResult> {
  const token = await requireToken();
  try {
    const result = await api<{ field_ids: number[] }>(`/farms/${farmId}/shapefile-imports/${importId}/commit`, {
      method: "POST",
      token,
      body: { name_template: nameTemplate, code_template: codeTemplate },
    });
    refresh();
    return { ok: true, count: result.field_ids.length };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 401) redirect("/login");
    return { ok: false, message: error.firstError() };
  }
}

export type CreateFarmState = { message: string } | undefined;

export async function createFarm(_: CreateFarmState, formData: FormData): Promise<CreateFarmState> {
  const token = await requireToken();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { message: "Give your farm a name." };

  try {
    await api<Farm>("/farms", { method: "POST", token, body: { name } });
  } catch (error) {
    if (error instanceof ApiError) return { message: error.firstError() };
    throw error;
  }
  refresh();
}

async function requireToken() {
  const token = await sessionToken();
  if (!token) redirect("/login");
  return token;
}

function failure(error: unknown): SaveFieldResult {
  if (!(error instanceof ApiError)) throw error;
  if (error.status === 401) redirect("/login");
  return error.status === 422 ? { ok: false, errors: error.errors } : { ok: false, message: error.message };
}
