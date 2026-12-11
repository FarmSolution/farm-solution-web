"use server";

import { redirect } from "next/navigation";

import {
  api,
  apiAll,
  ApiError,
  type Crop,
  type EventStatus,
  type EventType,
  type FieldErrors,
  type FieldEvent,
  type FieldSeasonRow,
  type MachineSummary,
  type Season,
  type YieldRecord,
  type YieldUnit,
} from "@/lib/api";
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

export type SaveEventResult =
  | { ok: true; event: FieldEvent }
  | { ok: false; message?: string; errors?: FieldErrors };

export async function fieldEvents(
  farmId: number,
  fieldId: number,
): Promise<FieldEvent[]> {
  return apiAll<FieldEvent>(
    `/farms/${farmId}/fields/${fieldId}/events`,
    await requireToken(),
  );
}

/** Every field's events overlapping `from`–`to` (inclusive days), for the timeline. */
export async function farmEvents(
  farmId: number,
  from: string,
  to: string,
): Promise<FieldEvent[]> {
  return api<FieldEvent[]>(`/farms/${farmId}/events?from=${from}&to=${to}`, {
    token: await requireToken(),
  });
}

export async function saveEvent(
  farmId: number,
  fieldId: number,
  eventId: number | null,
  input: EventInput,
): Promise<SaveEventResult> {
  const token = await requireToken();
  if (!input.starts_on)
    return {
      ok: false,
      errors: { occurred_at: ["Choose the day the work starts."] },
    };

  const { starts_on, ends_on, ...rest } = input;
  const body = {
    ...rest,
    occurred_at: `${starts_on}T00:00:00Z`,
    ends_at: ends_on && ends_on !== starts_on ? `${ends_on}T00:00:00Z` : null,
  };
  const path = `/farms/${farmId}/fields/${fieldId}/events${eventId ? `/${eventId}` : ""}`;
  try {
    const event = await api<FieldEvent>(path, {
      method: eventId ? "PATCH" : "POST",
      token,
      body,
    });
    return { ok: true, event };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteEvent(
  farmId: number,
  fieldId: number,
  eventId: number,
): Promise<SaveEventResult | undefined> {
  const token = await requireToken();
  try {
    await api(`/farms/${farmId}/fields/${fieldId}/events/${eventId}`, {
      method: "DELETE",
      token,
    });
  } catch (error) {
    return failure(error);
  }
}

export async function fieldYields(
  farmId: number,
  fieldId: number,
): Promise<YieldRecord[]> {
  return apiAll<YieldRecord>(
    `/farms/${farmId}/fields/${fieldId}/yields`,
    await requireToken(),
  );
}

/** What the yield form needs: the farm's seasons and crops, and the field's crop in each season. */
export type YieldContext = {
  seasons: Season[];
  fieldSeasons: FieldSeasonRow[];
  crops: Crop[];
  /** Names of the machines operators may pick: shown in the app and in service. */
  machines: string[];
};

export async function yieldContext(
  farmId: number,
  fieldId: number,
): Promise<YieldContext> {
  const token = await requireToken();
  const [seasons, fieldSeasons, crops, machines] = await Promise.all([
    apiAll<Season>(`/farms/${farmId}/seasons`, token),
    apiAll<FieldSeasonRow>(
      `/farms/${farmId}/fields/${fieldId}/field-seasons`,
      token,
    ),
    apiAll<Crop>(`/farms/${farmId}/crops`, token),
    api<MachineSummary[]>(`/farms/${farmId}/machines`, { token }),
  ]);
  return {
    seasons,
    fieldSeasons,
    crops,
    machines: machines
      .filter((machine) => machine.in_app && !machine.out_of_service_at)
      .map((machine) => machine.name),
  };
}

export type YieldInput = {
  quantity: string;
  unit: YieldUnit;
  moisture_percent: string | null;
};

export type SaveYieldResult =
  | { ok: true; record: YieldRecord | null }
  | { ok: false; message?: string; errors?: FieldErrors };

/** Records or corrects the yield of an activity; `null` removes it. */
export async function saveEventYield(
  farmId: number,
  fieldId: number,
  eventId: number,
  input: YieldInput | null,
): Promise<SaveYieldResult> {
  const token = await requireToken();
  const path = `/farms/${farmId}/fields/${fieldId}/events/${eventId}/yield`;
  try {
    if (!input) {
      await api(path, { method: "DELETE", token });
      return { ok: true, record: null };
    }
    const record = await api<YieldRecord>(path, {
      method: "PUT",
      token,
      body: input,
    });
    return { ok: true, record };
  } catch (error) {
    const result = failure(error);
    return result.ok ? { ok: true, record: null } : result;
  }
}

/** Plans a crop on the field for a season, so the season's yields have something to count against. */
export async function planCrop(
  farmId: number,
  fieldId: number,
  seasonId: number,
  cropId: number,
): Promise<
  { ok: true; fieldSeason: FieldSeasonRow } | { ok: false; message: string }
> {
  const token = await requireToken();
  try {
    const fieldSeason = await api<FieldSeasonRow>(
      `/farms/${farmId}/fields/${fieldId}/field-seasons`,
      {
        method: "POST",
        token,
        body: { season_id: seasonId, crop_id: cropId },
      },
    );
    return { ok: true, fieldSeason };
  } catch (error) {
    const result = failure(error);
    return {
      ok: false,
      message: result.ok
        ? ""
        : (result.message ??
          Object.values(result.errors ?? {})[0]?.[0] ??
          "The crop couldn't be planned."),
    };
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
  return error.status === 422
    ? { ok: false, errors: error.errors }
    : { ok: false, message: error.message };
}
