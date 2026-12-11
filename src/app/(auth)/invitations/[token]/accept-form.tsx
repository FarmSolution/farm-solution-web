"use client";

import { useActionState, useState } from "react";

import { acceptInvitation } from "@/actions/members";
import {
  ErrorAlert,
  Field,
  inputClass,
  PasswordInput,
  SubmitButton,
} from "@/components/auth/form-controls";
import type { InvitationSummary } from "@/lib/api";

const ROLES = {
  owner: "an owner",
  manager: "a manager",
  operator: "an operator",
  viewer: "a viewer",
} as const;

export function AcceptForm({
  token,
  invitation,
}: {
  token: string;
  invitation: InvitationSummary;
}) {
  const [state, action, pending] = useActionState(
    acceptInvitation.bind(null, token, invitation),
    undefined,
  );
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  if (state?.joined)
    return (
      <div className="flex w-full max-w-[360px] flex-col gap-3">
        <h1 className="text-2xl leading-[30px] font-semibold tracking-[-0.015em]">
          You&apos;re in
        </h1>
        <p className="text-[13.5px] leading-5 text-ink-muted">
          You joined {invitation.farm_name}. Open the FarmSolution operator app
          on your phone and sign in with{" "}
          <span className="font-medium text-ink">{invitation.email}</span> and
          your password.
        </p>
      </div>
    );

  return (
    <form action={action} className="flex w-full max-w-[360px] flex-col gap-5">
      <div>
        <h1 className="text-2xl leading-[30px] font-semibold tracking-[-0.015em]">
          Join {invitation.farm_name}
        </h1>
        <p className="mt-1.5 text-[13.5px] leading-5 text-ink-muted">
          Hello {invitation.name}, you are invited as {ROLES[invitation.role]}.{" "}
          {invitation.has_account
            ? "Enter the password of your FarmSolution account to accept."
            : "Choose a password to create your account."}
        </p>
      </div>

      {state?.message && <ErrorAlert>{state.message}</ErrorAlert>}

      <div className="flex flex-col gap-3.5">
        <Field label="Email">
          <input
            type="email"
            value={invitation.email}
            readOnly
            autoComplete="username"
            className={`${inputClass()} text-ink-muted`}
          />
        </Field>
        <Field
          label="Password"
          error={state?.errors?.password?.[0]}
          hint={
            invitation.has_account ? undefined : (
              <span className="text-xs text-ink-subtle">
                At least 8 characters.
              </span>
            )
          }
        >
          <PasswordInput
            name="password"
            autoComplete={
              invitation.has_account ? "current-password" : "new-password"
            }
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            invalid={Boolean(state?.errors?.password)}
          />
        </Field>
        {!invitation.has_account && (
          <Field
            label="Confirm password"
            error={state?.errors?.password_confirmation?.[0]}
          >
            <PasswordInput
              name="password_confirmation"
              autoComplete="new-password"
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              invalid={Boolean(state?.errors?.password_confirmation)}
            />
          </Field>
        )}
      </div>

      <SubmitButton pending={pending}>
        {pending ? "Joining…" : `Join ${invitation.farm_name}`}
      </SubmitButton>
    </form>
  );
}
