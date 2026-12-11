"use server";

import { redirect } from "next/navigation";

import { api, apiAll, ApiError, type EventStatus, type EventType, type FieldErrors, type FieldEvent } from "@/lib/api";
import { sessionToken } from "@/lib/session";

export type EventInput = {
  event_type: EventType;
  status: EventStatus;
  /** Calendar days, `YYYY-MM-DD`. */
  starts_on: string;
  ends_on: string | null;
  title: string | null;
  product: string | null;
  quantity: string | null;
  unit: string | null;
  cut_number: number | null;
  operator: string | null;
  machine: string | null;
  notes: string | null;
};

export type SaveEventResult = { ok: true; event: FieldEvent } | { ok: false; message?: string; errors?: FieldErrors };

export async function fieldEvents(farmId: number, fieldId: number): Promise<FieldEvent[]> {
  return apiAll<FieldEvent>(`/farms/${farmId}/fields/${fieldId}/events`, await requireToken());
}

/** Every field's events overlapping `from`–`to` (inclusive days), for the timeline. */
export async function farmEvents(farmId: number, from: string, to: string): Promise<FieldEvent[]> {
  return api<FieldEvent[]>(`/farms/${farmId}/events?from=${from}&to=${to}`, { token: await requireToken() });
}

export async function saveEvent(
  farmId: number,
  fieldId: number,
  eventId: number | null,
  input: EventInput,
): Promise<SaveEventResult> {
  const token = await requireToken();
  if (!input.starts_on) return { ok: false, errors: { occurred_at: ["Choose the day the work starts."] } };

  const { starts_on, ends_on, ...rest } = input;
  const body = {
    ...rest,
    occurred_at: `${starts_on}T00:00:00Z`,
    ends_at: ends_on && ends_on !== starts_on ? `${ends_on}T00:00:00Z` : null,
  };
  const path = `/farms/${farmId}/fields/${fieldId}/events${eventId ? `/${eventId}` : ""}`;
  try {
    const event = await api<FieldEvent>(path, { method: eventId ? "PATCH" : "POST", token, body });
    return { ok: true, event };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteEvent(farmId: number, fieldId: number, eventId: number): Promise<SaveEventResult | undefined> {
  const token = await requireToken();
  try {
    await api(`/farms/${farmId}/fields/${fieldId}/events/${eventId}`, { method: "DELETE", token });
  } catch (error) {
    return failure(error);
  }
}

async function requireToken() {
  const token = await sessionToken();
  if (!token) redirect("/login");
  return token;
}

function failure(error: unknown): SaveEventResult {
  if (!(error instanceof ApiError)) throw error;
  if (error.status === 401) redirect("/login");
  return error.status === 422 ? { ok: false, errors: error.errors } : { ok: false, message: error.message };
}
