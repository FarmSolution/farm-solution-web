"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { login } from "@/actions/auth";
import { ErrorAlert, Field, inputClass, PasswordInput, SubmitButton } from "@/components/auth/form-controls";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const failed = Boolean(state?.message);

  return (
    <form action={action} className="flex w-full max-w-[360px] flex-col gap-5">
      <div>
        <h1 className="text-2xl leading-[30px] font-semibold tracking-[-0.015em]">Sign in</h1>
        <p className="mt-1.5 text-[13.5px] leading-5 text-ink-muted">
          Welcome back. Pick up where you left off on the map.
        </p>
      </div>

      {state?.message && <ErrorAlert>{state.message}</ErrorAlert>}

      <div className="flex flex-col gap-3.5">
        <Field label="Email">
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@farm.ro"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={failed || undefined}
            className={inputClass(failed)}
          />
        </Field>
        <Field label="Password">
          <PasswordInput
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={failed}
          />
        </Field>
        <label className="flex cursor-pointer items-center gap-2 text-ink-muted">
          <input
            name="remember"
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="m-0 size-4 accent-accent"
          />
          Keep me signed in on this computer
        </label>
      </div>

      <SubmitButton pending={pending}>{pending ? "Signing in…" : "Sign in"}</SubmitButton>

      <p className="text-center text-ink-muted">
        New to FarmSolution?{" "}
        <Link href="/register" className="font-medium text-accent hover:text-accent-link-hover hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
