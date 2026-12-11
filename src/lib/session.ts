import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { api, ApiError, type User } from "@/lib/api";

const COOKIE = "fs_token";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export async function startSession(token: string, remember: boolean) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(remember && { maxAge: THIRTY_DAYS }),
  });
}

export async function sessionToken() {
  return (await cookies()).get(COOKIE)?.value;
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export const currentUser = cache(async () => {
  const token = await sessionToken();
  if (!token) redirect("/login");

  try {
    return { user: await api<User>("/me", { token }), token };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login");
    throw error;
  }
});

/** Names the browser, so the users screen can list where someone is signed in. */
export async function deviceName() {
  const agent = (await headers()).get("user-agent") ?? "";
  const browser =
    [
      ["Edg/", "Edge"],
      ["OPR/", "Opera"],
      ["Firefox/", "Firefox"],
      ["Chrome/", "Chrome"],
      ["Safari/", "Safari"],
    ].find(([token]) => agent.includes(token))?.[1] ?? "Browser";
  const system =
    [
      ["Windows", "Windows"],
      ["Android", "Android"],
      ["iPhone", "iPhone"],
      ["iPad", "iPad"],
      ["Mac OS", "macOS"],
      ["Linux", "Linux"],
    ].find(([token]) => agent.includes(token))?.[1] ?? null;
  return system ? `${browser} on ${system}` : browser;
}
