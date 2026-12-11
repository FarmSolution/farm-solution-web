"use client";

import { useActionState, useState } from "react";

import { register } from "@/actions/auth";
import { ErrorAlert, Field, inputClass, PasswordInput, SubmitButton } from "@/components/auth/form-controls";

const MIN_PASSWORD = 8;

const strengths = [
  { color: "var(--color-line-strong)", label: "At least 8 characters" },
  { color: "var(--color-danger)", label: "Weak · add letters, numbers and a symbol" },
  { color: "var(--color-warning)", label: "Fair · add a number or symbol" },
  { color: "var(--color-warning)", label: "Good · add a symbol or more length" },
  { color: "var(--color-accent)", label: "Strong password" },
];

function passwordScore(password: string) {
  let score = 0;
  if (password.length >= MIN_PASSWORD) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score++;
  return score;
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  const [values, setValues] = useState({
    first_name: "",
    last_name: "",
    farm_name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });
  const [agreed, setAgreed] = useState(false);

  const errors = state?.errors ?? {};
  const error = (key: string) => errors[key]?.[0];
  const firstNameError = error("first_name") ?? error("name");

  const bind = (key: keyof typeof values) => ({
    name: key,
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });

  const score = passwordScore(values.password);
  const strength = strengths[score];

  return (
    <form action={action} className="flex w-full max-w-[400px] flex-col gap-[18px]">
      <div>
        <h1 className="text-2xl leading-[30px] font-semibold tracking-[-0.015em]">Create your account</h1>
        <p className="mt-1.5 text-[13.5px] leading-5 text-ink-muted">
          Set up your farm, then import your APIA parcels or draw fields on the map.
        </p>
      </div>

      {state?.message && <ErrorAlert>{state.message}</ErrorAlert>}

      <div className="flex flex-col gap-3.5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={firstNameError}>
            <input
              {...bind("first_name")}
              autoComplete="given-name"
              required
              aria-invalid={Boolean(firstNameError) || undefined}
              className={inputClass(Boolean(firstNameError))}
            />
          </Field>
          <Field label="Last name" error={error("last_name")}>
            <input
              {...bind("last_name")}
              autoComplete="family-name"
              required
              aria-invalid={Boolean(error("last_name")) || undefined}
              className={inputClass(Boolean(error("last_name")))}
            />
          </Field>
        </div>

        <Field
          label="Farm name"
          error={error("farm_name")}
          hint={<span className="text-xs text-ink-subtle">You can add more farms later.</span>}
        >
          <input
            {...bind("farm_name")}
            autoComplete="organization"
            required
            aria-invalid={Boolean(error("farm_name")) || undefined}
            className={inputClass(Boolean(error("farm_name")))}
          />
        </Field>

        <Field label="Email" error={error("email")}>
          <input
            {...bind("email")}
            type="email"
            autoComplete="email"
            required
            aria-invalid={Boolean(error("email")) || undefined}
            className={inputClass(Boolean(error("email")))}
          />
        </Field>

        <Field
          label="Password"
          error={error("password")}
          hint={<span className="text-xs" style={{ color: score === 0 ? "var(--color-ink-subtle)" : strength.color }}>{strength.label}</span>}
        >
          <PasswordInput
            {...bind("password")}
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            invalid={Boolean(error("password"))}
          />
          <span className="mt-0.5 grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((bar) => (
              <span
                key={bar}
                className="h-[3px] rounded-sm"
                style={{ background: bar <= score ? strength.color : "var(--color-track)" }}
              />
            ))}
          </span>
        </Field>

        <Field label="Confirm password" error={error("password_confirmation")}>
          <PasswordInput
            {...bind("password_confirmation")}
            autoComplete="new-password"
            required
            invalid={Boolean(error("password_confirmation"))}
          />
        </Field>

        <label className="flex cursor-pointer items-start gap-2 leading-[19px] text-ink-muted">
          <input
            name="terms"
            type="checkbox"
            required
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="m-0 mt-px size-4 flex-none accent-accent"
          />
          <span>I agree to the Terms and Privacy policy.</span>
        </label>
        {error("terms") && <span className="-mt-2 text-xs text-danger-ink">{error("terms")}</span>}
      </div>

      <SubmitButton pending={pending}>
        {pending ? "Creating account…" : "Create account"}
      </SubmitButton>
    </form>
  );
}
