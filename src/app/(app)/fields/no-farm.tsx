"use client";

import { useActionState } from "react";

import { createFarm } from "@/actions/fields";

export function NoFarm() {
  const [state, action, pending] = useActionState(createFarm, undefined);

  return (
    <main className="m-auto w-full max-w-[400px] p-6">
      <form
        action={action}
        className="flex flex-col gap-4 rounded-lg border border-line bg-raised p-6"
      >
        <div>
          <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
            Set up your farm
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-5 text-ink-subtle">
            Fields belong to a farm. Name yours to start adding fields.
          </p>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-medium text-ink-muted">
            Farm name
          </span>
          <input
            name="name"
            required
            autoComplete="organization"
            className="h-9 rounded-md border border-line bg-raised px-3 focus:border-focus focus:outline-none"
          />
          {state?.message && (
            <span className="text-xs text-danger-ink">{state.message}</span>
          )}
        </label>
        <button
          type="submit"
          disabled={pending}
          className="h-9 cursor-pointer rounded-md bg-accent font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Creating…" : "Create farm"}
        </button>
      </form>
    </main>
  );
}
