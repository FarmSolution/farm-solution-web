"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import {
  api,
  ApiError,
  type FarmRole,
  type FieldErrors,
  type InvitationSummary,
  type IssuedToken,
} from "@/lib/api";
import { deviceName, sessionToken, startSession } from "@/lib/session";

export type ActionResult =
  { ok: true } | { ok: false; message?: string; errors?: FieldErrors };

export type NewUserInput = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role: FarmRole;
  /** Emails a link, or creates the account with a password handed over in person. */
  how: "email" | "password";
  password: string;
};

export async function addUser(
  farmId: number,
  input: NewUserInput,
): Promise<ActionResult> {
  const errors: FieldErrors = {};
  if (!input.first_name.trim()) errors.first_name = ["Enter their first name."];
  if (!input.last_name.trim()) errors.last_name = ["Enter their last name."];
  if (!input.email.trim()) errors.email = ["Enter their email address."];
  if (input.how === "password" && input.password && input.password.length < 8)
    errors.password = ["Use at least 8 characters."];
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const body = {
    name: `${input.first_name.trim()} ${input.last_name.trim()}`,
    email: input.email.trim(),
    phone: input.phone.trim() || null,
    role: input.role,
    ...(input.how === "password" &&
      input.password && { password: input.password }),
  };
  return send(
    input.how === "email"
      ? `/farms/${farmId}/invitations`
      : `/farms/${farmId}/members`,
    "POST",
    body,
  );
}

export type MemberChanges = {
  role?: FarmRole;
  web_access?: boolean;
  app_access?: boolean;
  active?: boolean;
};

export async function updateMember(
  farmId: number,
  memberId: number,
  changes: MemberChanges,
) {
  return send(`/farms/${farmId}/members/${memberId}`, "PATCH", changes);
}

export async function signOutDevice(
  farmId: number,
  memberId: number,
  deviceId: number,
) {
  return send(
    `/farms/${farmId}/members/${memberId}/devices/${deviceId}`,
    "DELETE",
  );
}

export async function updateInvitation(
  farmId: number,
  invitationId: number,
  changes: Omit<MemberChanges, "active">,
) {
  return send(
    `/farms/${farmId}/invitations/${invitationId}`,
    "PATCH",
    changes,
  );
}

export async function resendInvitation(farmId: number, invitationId: number) {
  return send(
    `/farms/${farmId}/invitations/${invitationId}/delivery`,
    "POST",
  );
}

/** Issues a new link to share by hand; the emailed link stops working. */
export async function issueInvitationLink(
  farmId: number,
  invitationId: number,
): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const token = await sessionToken();
  if (!token) redirect("/login");

  try {
    const { url } = await api<{ url: string }>(
      `/farms/${farmId}/invitations/${invitationId}/link`,
      { method: "POST", token },
    );
    refresh();
    return { ok: true, url };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 401) redirect("/login");
    return { ok: false, message: error.message };
  }
}

export async function cancelInvitation(farmId: number, invitationId: number) {
  return send(`/farms/${farmId}/invitations/${invitationId}`, "DELETE");
}

export type AcceptState =
  | { message?: string; errors?: FieldErrors; joined?: boolean }
  | undefined;

/**
 * Joins the farm from an emailed link. People who may use the website are signed in
 * straight away; operators without website access are told to open the app instead.
 */
export async function acceptInvitation(
  token: string,
  invitation: Pick<InvitationSummary, "email" | "web_access" | "has_account">,
  _: AcceptState,
  formData: FormData,
): Promise<AcceptState> {
  const password = String(formData.get("password") ?? "");
  if (
    !invitation.has_account &&
    password !== formData.get("password_confirmation")
  )
    return { errors: { password_confirmation: ["The passwords don't match."] } };

  try {
    await api(`/invitations/${token}/acceptance`, {
      method: "POST",
      body: { password },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 404 || error.status === 410)
      return {
        message:
          "This invitation is no longer valid. Ask the farm for a new one.",
      };
    return error.status === 422
      ? { errors: error.errors }
      : { message: error.firstError() };
  }

  if (!invitation.web_access) return { joined: true };

  const issued = await api<IssuedToken>("/login", {
    method: "POST",
    body: {
      email: invitation.email,
      password,
      device_name: await deviceName(),
      client: "web",
    },
  }).catch(() => null);
  if (!issued) redirect("/login");
  await startSession(issued.token, false);
  redirect("/map");
}

async function send(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<ActionResult> {
  const token = await sessionToken();
  if (!token) redirect("/login");

  try {
    await api(path, { method, token, body });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 401) redirect("/login");
    return error.status === 422
      ? { ok: false, errors: error.errors, message: error.firstError() }
      : { ok: false, message: error.message };
  }
  refresh();
  return { ok: true };
}
