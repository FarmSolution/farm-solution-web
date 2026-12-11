import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { api, ApiError, type InvitationSummary } from "@/lib/api";

import { FieldMap } from "../../login/field-map";
import { AcceptForm } from "./accept-form";

export const metadata: Metadata = { title: "Join a farm" };

export default function InvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <AuthShell aside={<FieldMap />}>
      <Suspense
        fallback={<p className="text-ink-subtle">Opening your invitation…</p>}
      >
        <Invitation params={params} />
      </Suspense>
    </AuthShell>
  );
}

async function Invitation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  let invitation: InvitationSummary;
  try {
    invitation = await api<InvitationSummary>(
      `/invitations/${encodeURIComponent(token)}`,
    );
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.status === 410)
    )
      return <Unavailable expired={error.status === 410} />;
    throw error;
  }

  return <AcceptForm token={token} invitation={invitation} />;
}

function Unavailable({ expired }: { expired: boolean }) {
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-3">
      <h1 className="text-2xl leading-[30px] font-semibold tracking-[-0.015em]">
        {expired
          ? "This invitation has expired"
          : "This invitation isn't valid"}
      </h1>
      <p className="text-[13.5px] leading-5 text-ink-muted">
        {expired
          ? "Invitation links work for 7 days. Ask the farm's owner or manager to send it again."
          : "It may have been accepted already, cancelled, or replaced by a newer email. Ask the farm for a new invitation, or sign in if you have already joined."}
      </p>
      <Link
        href="/login"
        className="font-medium text-accent hover:text-accent-link-hover hover:underline"
      >
        Go to sign in
      </Link>
    </div>
  );
}
