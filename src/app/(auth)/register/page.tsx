import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";

import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <AuthShell
      headerAction={
        <span className="text-ink-muted">
          Have an account?{" "}
          <Link href="/login" className="font-medium text-accent hover:text-accent-link-hover hover:underline">
            Sign in
          </Link>
        </span>
      }
      aside={<SetupSteps />}
    >
      <RegisterForm />
    </AuthShell>
  );
}

const steps = [
  { title: "Create your account", body: "Your farm and season are set up for you." },
  {
    title: "Add your fields",
    body: "Import APIA parcels with their declared areas, or draw boundaries on satellite imagery.",
  },
  {
    title: "Log your first activity",
    body: "Sowing, spraying, mowing or baling — each one lands on the field's timeline.",
  },
];

function SetupSteps() {
  return (
    <div className="flex size-full items-center justify-center bg-sunken p-12">
      <svg
        viewBox="0 0 900 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="absolute inset-0 size-full opacity-35"
      >
        <defs>
          <pattern id="setup-grid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M60 0H0V60" fill="none" stroke="#ffffff" strokeOpacity=".06" />
          </pattern>
        </defs>
        <rect width="900" height="900" fill="url(#setup-grid)" />
        <g fill="none" strokeWidth="1.5">
          <polygon points="120,120 420,90 440,360 140,392" stroke="#D4B46A" />
          <polygon points="460,90 780,110 790,330 470,350" stroke="#5EA592" />
          <polygon points="150,420 440,390 460,700 170,730" stroke="#CF9F78" />
          <polygon points="480,380 790,360 800,690 500,710" stroke="#86B27A" />
        </g>
      </svg>

      <div className="relative flex w-full max-w-[440px] flex-col gap-5">
        <h2 className="text-xl leading-[27px] font-semibold tracking-[-0.01em]">Ready in three steps</h2>
        <ol className="flex flex-col gap-3">
          {steps.map((step, index) => {
            const current = index === 0;
            return (
              <li
                key={step.title}
                aria-current={current ? "step" : undefined}
                className={`flex gap-3.5 rounded-[10px] border bg-raised px-4 py-3.5 ${current ? "border-line-strong" : "border-line"}`}
              >
                <span
                  className={`flex size-[26px] flex-none items-center justify-center rounded-full text-[12.5px] font-semibold ${
                    current ? "bg-accent text-on-accent" : "border border-line-strong text-ink-muted"
                  }`}
                >
                  {index + 1}
                </span>
                <span className="flex flex-col gap-[3px]">
                  <span className="text-sm font-semibold">{step.title}</span>
                  <span className="leading-[19px] text-ink-muted">{step.body}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
