import { Suspense } from "react";

import { logout } from "@/actions/auth";
import { api, ApiError, type Farm } from "@/lib/api";
import { currentUser } from "@/lib/session";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-10">
      <Suspense fallback={<p className="text-ink-muted">Loading your account…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  const { user, token } = await currentUser();
  const farm = user.current_farm_id
    ? await api<Farm>(`/farms/${user.current_farm_id}`, { token }).catch((error) => {
        if (error instanceof ApiError) return null;
        throw error;
      })
    : null;

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5 rounded-[10px] border border-line bg-raised p-6">
      <div>
        <h1 className="text-xl leading-[27px] font-semibold tracking-[-0.01em]">Signed in as {user.name}</h1>
        <p className="mt-1.5 text-[13.5px] leading-5 text-ink-muted">
          {farm ? `Current farm: ${farm.name}` : "You don't have a farm yet."}
        </p>
      </div>
      <form action={logout}>
        <button
          type="submit"
          className="h-10 w-full cursor-pointer rounded-md border border-line-strong text-sm font-semibold hover:bg-line"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
