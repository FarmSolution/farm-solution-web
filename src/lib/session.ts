import { cookies } from "next/headers";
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
