import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";

import { FieldMap } from "./field-map";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthShell aside={<FieldMap />}>
      <LoginForm />
    </AuthShell>
  );
}
