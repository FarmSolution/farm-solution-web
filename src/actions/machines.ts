"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import {
  api,
  ApiError,
  type FieldErrors,
  type Machine,
  type MachineType,
} from "@/lib/api";
import { sessionToken } from "@/lib/session";

export type MachineResult<T = undefined> =
  | { ok: true; value: T }
  | { ok: false; message?: string; errors?: FieldErrors };

export type MachineInput = {
  machine_type: MachineType;
  name: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  registration: string | null;
  serial_number: string | null;
  meter_reading: number | null;
  power_hp: number | null;
  working_width_m: string | null;
  capacity_l: number | null;
  service_interval: number | null;
  inspection_expires_on: string | null;
  insurance_expires_on: string | null;
  in_app: boolean;
  notes: string | null;
};

export async function addMachine(farmId: number, input: MachineInput) {
  return send<Machine>(`/farms/${farmId}/machines`, "POST", input);
}

export async function saveMachine(
  farmId: number,
  machineId: number,
  changes: Partial<MachineInput>,
) {
  return send<Machine>(`/farms/${farmId}/machines/${machineId}`, "PATCH", changes);
}

export async function deleteMachine(farmId: number, machineId: number) {
  return send(`/farms/${farmId}/machines/${machineId}`, "DELETE");
}

export async function takeOutOfService(
  farmId: number,
  machineId: number,
  note: string,
) {
  return send(`/farms/${farmId}/machines/${machineId}/outage`, "PUT", {
    note: note.trim() || null,
  });
}

export async function returnToService(farmId: number, machineId: number) {
  return send(`/farms/${farmId}/machines/${machineId}/outage`, "DELETE");
}

export async function setPartners(
  farmId: number,
  machineId: number,
  machineIds: number[],
) {
  return send(`/farms/${farmId}/machines/${machineId}/pairings`, "PUT", {
    machine_ids: machineIds,
  });
}

export async function setOperators(
  farmId: number,
  machineId: number,
  userIds: number[],
) {
  return send(`/farms/${farmId}/machines/${machineId}/operators`, "PUT", {
    user_ids: userIds,
  });
}

export async function logService(
  farmId: number,
  machineId: number,
  service: { performed_on: string; reading: number | null; notes: string | null },
) {
  return send(`/farms/${farmId}/machines/${machineId}/services`, "POST", service);
}

async function send<T = undefined>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<MachineResult<T>> {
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
  refresh();
  return { ok: true, value };
}
