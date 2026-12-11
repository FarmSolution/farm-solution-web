"use server";

import { redirect } from "next/navigation";

import {
  api,
  ApiError,
  type Farm,
  type FieldErrors,
  type IssuedToken,
} from "@/lib/api";
import { deviceName, endSession, sessionToken, startSession } from "@/lib/session";


export type LoginState = { message: string } | undefined;

export async function login(
  _: LoginState,
  formData: FormData,
): Promise<LoginState> {
  let issued: IssuedToken;
  try {
    issued = await api<IssuedToken>("/login", {
      method: "POST",
      body: {
        email: text(formData, "email"),
        password: formData.get("password") ?? "",
        device_name: await deviceName(),
        client: "web",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) return { message: error.firstError() };
    throw error;
  }

  await startSession(issued.token, formData.get("remember") === "on");
  redirect("/map");
}

export type RegisterState =
  { message?: string; errors?: FieldErrors } | undefined;

export async function register(
  _: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const firstName = text(formData, "first_name");
  const lastName = text(formData, "last_name");
  const farmName = text(formData, "farm_name");
  const password = String(formData.get("password") ?? "");

  const errors: FieldErrors = {};
  if (!firstName) errors.first_name = ["Enter your first name."];
  if (!lastName) errors.last_name = ["Enter your last name."];
  if (!farmName) errors.farm_name = ["Give your farm a name."];
  if (password !== formData.get("password_confirmation")) {
    errors.password_confirmation = ["The passwords don't match."];
  }
  if (formData.get("terms") !== "on")
    errors.terms = ["Accept the terms to continue."];
  if (Object.keys(errors).length > 0) return { errors };

  let issued: IssuedToken;
  try {
    issued = await api<IssuedToken>("/register", {
      method: "POST",
      body: {
        name: `${firstName} ${lastName}`,
        email: text(formData, "email"),
        password,
        device_name: await deviceName(),
        client: "web",
      },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return error.status === 422
      ? { errors: error.errors }
      : { message: error.firstError() };
  }

  await startSession(issued.token, true);

  // The account already exists at this point, so a failed farm creation must not
  // send the person back to a form whose email is now taken; they can add the farm later.
  await api<Farm>("/farms", {
    method: "POST",
    token: issued.token,
    body: { name: farmName },
  }).catch((error) => {
    if (!(error instanceof ApiError)) throw error;
  });

  redirect("/map");
}

export async function logout() {
  const token = await sessionToken();
  if (token) {
    await api("/logout", { method: "POST", token }).catch(() => {});
  }
  await endSession();
  redirect("/login");
}

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

