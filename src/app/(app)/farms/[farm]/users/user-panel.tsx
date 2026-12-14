"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";

import {
  cancelInvitation,
  issueInvitationLink,
  resendInvitation,
  signOutDevice,
  updateInvitation,
  updateMember,
  type ActionResult,
  type MemberChanges,
} from "@/actions/members";
import { FARM_ROLES, type FarmRole } from "@/lib/api";
import { useFarmHref } from "@/lib/use-farm-href";

import {
  formatDay,
  formatMoment,
  initials,
  ROLE_AVATARS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  STATUS_BADGES,
  STATUS_LABELS,
  type Person,
} from "./user-labels";

type Draft = { role: FarmRole; web: boolean; app: boolean };

export function UserPanel({
  farm,
  person,
  usualMachines,
  myRole,
  isMe,
  onDone,
}: {
  farm: { id: number; timezone: string };
  person: Person;
  /** Machines this person usually drives; the app suggests them first. */
  usualMachines: string[];
  myRole: FarmRole;
  isMe: boolean;
  /** Reports what happened; `gone` when the person left the list. */
  onDone: (message: string, gone?: boolean) => void;
}) {
  const initial: Draft = { role: person.role, web: person.web, app: person.app };
  const href = useFarmHref();
  const [draft, setDraft] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  // Shown when the browser won't let us write to the clipboard.
  const [link, setLink] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const editable =
    (myRole === "owner" || myRole === "manager") &&
    (person.role !== "owner" || myRole === "owner");
  const off = person.status === "off";
  const dirty =
    draft.role !== initial.role ||
    draft.web !== initial.web ||
    draft.app !== initial.app;
  const ownerKeepsWebsite = draft.role === "owner";

  const run = (
    action: () => Promise<ActionResult>,
    success: string,
    gone?: boolean,
  ) =>
    startTransition(async () => {
      setMessage(null);
      const result = await action();
      if (result.ok) onDone(success, gone);
      else setMessage(result.message ?? "That didn't work. Try again.");
    });

  const save = () => {
    const changes: MemberChanges = {};
    if (draft.role !== initial.role) changes.role = draft.role;
    if (draft.web !== initial.web) changes.web_access = draft.web;
    if (draft.app !== initial.app) changes.app_access = draft.app;
    run(
      () =>
        person.kind === "member"
          ? updateMember(farm.id, person.member.id, changes)
          : updateInvitation(farm.id, person.invitation.id, changes),
      `Changes to ${person.name} saved`,
    );
  };

  const toggleActive = () =>
    person.kind === "member" &&
    run(
      () => updateMember(farm.id, person.member.id, { active: off }),
      off
        ? `${person.name} can sign in again`
        : `${person.name} can no longer sign in. Their history is kept.`,
    );

  const copyLink = () =>
    person.kind === "invitation" &&
    startTransition(async () => {
      setMessage(null);
      const result = await issueInvitationLink(farm.id, person.invitation.id);
      if (!result.ok) return setMessage(result.message);
      try {
        await navigator.clipboard.writeText(result.url);
        setLink(null);
        onDone("Invitation link copied. The emailed link no longer works.");
      } catch {
        setLink(result.url);
      }
    });

  const cancel = () =>
    person.kind === "invitation" &&
    run(
      () => cancelInvitation(farm.id, person.invitation.id),
      `Invitation to ${person.email} cancelled`,
      true,
    );

  return (
    <aside
      aria-label="User details"
      className="flex w-[380px] flex-none flex-col border-l border-line bg-raised"
    >
      <div className="flex items-center gap-3 border-b border-line py-4 pr-3.5 pl-[18px]">
        <span
          className={`flex size-11 flex-none items-center justify-center rounded-full text-[15px] font-semibold ${off ? "bg-neutral-soft text-ink-subtle" : ROLE_AVATARS[person.role]}`}
        >
          {initials(person.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[17px] leading-[22px] font-semibold">
            {person.name}
          </h2>
          <p className="truncate text-[12.5px] text-ink-subtle">
            {person.email}
            {person.phone && ` · ${person.phone}`}
          </p>
        </div>
        <span
          className={`inline-flex h-[22px] items-center rounded px-2 text-[11.5px] font-medium ${STATUS_BADGES[person.status]}`}
        >
          {STATUS_LABELS[person.status]}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-[18px] py-4">
        {!editable && (
          <p className="rounded-md border border-line bg-sunken px-3 py-2 text-[12.5px] text-ink-muted">
            {myRole === "manager"
              ? "Only an owner can change another owner."
              : "Only owners and managers can change users."}
          </p>
        )}

        <section className="flex flex-col gap-2">
          <span className={LABEL} id="user-role-label">
            Role
          </span>
          <div
            role="radiogroup"
            aria-labelledby="user-role-label"
            className="flex flex-col gap-1"
          >
            {FARM_ROLES.map((role) => {
              const on = draft.role === role;
              const locked =
                !editable || (role === "owner" && myRole !== "owner");
              return (
                <button
                  key={role}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={locked}
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      role,
                      web: role === "owner" ? true : current.web,
                    }))
                  }
                  className={`flex items-start gap-2.5 rounded-md border px-2.5 py-2 text-left ${
                    on ? "border-accent bg-accent-soft" : "border-line"
                  } ${locked ? (on ? "cursor-default" : "cursor-default opacity-45") : "cursor-pointer hover:bg-selected"}`}
                >
                  <span
                    className={`mt-px size-4 flex-none rounded-full ${on ? "border-[5px] border-accent" : "border-[1.5px] border-line-strong"}`}
                  />
                  <span className="flex flex-col gap-px">
                    <span className="font-medium">{ROLE_LABELS[role]}</span>
                    <span className="text-xs text-ink-subtle">
                      {ROLE_DESCRIPTIONS[role]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <span className={LABEL}>Can sign in to</span>
          <div className="flex flex-col overflow-hidden rounded-lg border border-line">
            <AccessRow
              icon={<path d="M2 4h20v13H2zM8 21h8M12 17v4" />}
              label="Website"
              meta={
                ownerKeepsWebsite
                  ? "Owners always keep the website"
                  : draft.web
                    ? "Map, fields, timeline and reports"
                    : "No access"
              }
              on={draft.web}
              disabled={!editable || ownerKeepsWebsite}
              onToggle={() =>
                setDraft((current) => ({ ...current, web: !current.web }))
              }
            />
            <AccessRow
              icon={
                <>
                  <rect x="6" y="2" width="12" height="20" rx="2" />
                  <path d="M11 18h2" />
                </>
              }
              label="Operator app"
              meta={
                draft.app
                  ? "Today, agenda, nearby fields, log events"
                  : "No access"
              }
              on={draft.app}
              disabled={!editable}
              onToggle={() =>
                setDraft((current) => ({ ...current, app: !current.app }))
              }
              last
            />
          </div>
          {off && (
            <p className="text-xs text-ink-subtle">
              Deactivated: they can&apos;t sign in until reactivated, whatever
              is switched on here.
            </p>
          )}
        </section>

        {person.kind === "member" && (
          <section className="flex flex-col gap-2">
            <div className="flex items-center">
              <span className={`${LABEL} flex-1`}>
                Usual machines{" "}
                <span className="font-normal text-ink-subtle">
                  · suggested first in the app
                </span>
              </span>
              <Link
                href={href("/machinery")}
                className="text-xs text-accent hover:text-accent-link-hover"
              >
                Machinery
              </Link>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {usualMachines.length === 0 ? (
                <span className="text-[12.5px] text-ink-subtle">
                  None yet. Pick their machines under Machinery.
                </span>
              ) : (
                usualMachines.map((name) => (
                  <span
                    key={name}
                    className="flex h-[26px] items-center rounded bg-track px-[9px] text-[12.5px]"
                  >
                    {name}
                  </span>
                ))
              )}
            </div>
          </section>
        )}

        {person.kind === "member" && person.devices.length > 0 && (
          <section className="flex flex-col gap-2">
            <span className={LABEL}>Signed-in devices</span>
            {person.devices.map((device) => (
              <div
                key={device.id}
                className="flex items-center gap-2.5 rounded-lg border border-line bg-sunken px-3 py-2.5"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="flex-none text-ink-muted"
                >
                  {device.client === "app" ? (
                    <>
                      <rect x="6" y="2" width="12" height="20" rx="2" />
                      <path d="M11 18h2" />
                    </>
                  ) : (
                    <path d="M2 4h20v13H2zM8 21h8M12 17v4" />
                  )}
                </svg>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{device.name}</span>
                  <span
                    className="text-[11.5px] text-ink-subtle tabular-nums"
                    suppressHydrationWarning
                  >
                    {device.client === "app" ? "Operator app" : "Website"} ·{" "}
                    {device.last_used_at
                      ? `used ${formatMoment(device.last_used_at, farm.timezone)}`
                      : `signed in ${formatDay(device.created_at, farm.timezone)}`}
                  </span>
                </span>
                {editable && !isMe && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      run(
                        () =>
                          signOutDevice(farm.id, person.member.id, device.id),
                        `${person.name} signed out of ${device.name}`,
                      )
                    }
                    className="cursor-pointer rounded px-1.5 py-1 text-xs text-danger-ink hover:bg-track disabled:opacity-50"
                  >
                    Sign out
                  </button>
                )}
              </div>
            ))}
          </section>
        )}

        {person.kind === "invitation" && (
          <section className="flex flex-col gap-2 rounded-lg border border-line p-3">
            <span className={LABEL}>Invitation</span>
            <span
              className="text-[12.5px] text-ink-muted"
              suppressHydrationWarning
            >
              {new Date(person.invitation.expires_at) < new Date()
                ? `Expired ${formatDay(person.invitation.expires_at, farm.timezone)} · send it again for a new link`
                : `Sent ${formatDay(person.invitation.updated_at, farm.timezone)} · not accepted yet · link valid until ${formatDay(person.invitation.expires_at, farm.timezone)}`}
            </span>
            {editable && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => resendInvitation(farm.id, person.invitation.id),
                      `Invitation sent again to ${person.email}`,
                    )
                  }
                  className="h-[30px] cursor-pointer rounded-md border border-line-strong px-2.5 text-[12.5px] hover:bg-track disabled:opacity-50"
                >
                  Resend invitation
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={copyLink}
                  title="Makes a new link to share yourself. The emailed link stops working."
                  className="h-[30px] cursor-pointer rounded-md border border-line-strong px-2.5 text-[12.5px] hover:bg-track disabled:opacity-50"
                >
                  Copy invitation link
                </button>
              </div>
            )}
            {link && (
              <label className="flex flex-col gap-1">
                <span className="text-[12.5px] text-ink-muted">
                  Copy this link and send it to {person.name}:
                </span>
                <input
                  readOnly
                  value={link}
                  onFocus={(event) => event.target.select()}
                  className="h-[30px] rounded-md border border-line bg-sunken px-2 text-[12.5px] focus:border-focus focus:outline-none"
                />
              </label>
            )}
          </section>
        )}
      </div>

      {editable && (
        <div className="flex flex-none flex-col gap-2 border-t border-line px-[18px] py-3">
          {message && (
            <p role="alert" className="text-[12.5px] text-danger-ink">
              {message}
            </p>
          )}
          <div className="flex items-center gap-2">
            {person.kind === "invitation" ? (
              <button
                type="button"
                onClick={cancel}
                disabled={pending}
                className="h-8 cursor-pointer rounded-md border border-danger-line px-3 text-[12.5px] font-medium text-danger-ink hover:bg-track disabled:opacity-50"
              >
                Cancel invitation
              </button>
            ) : (
              !isMe &&
              person.role !== "owner" && (
                <button
                  type="button"
                  onClick={toggleActive}
                  disabled={pending}
                  className={`h-8 cursor-pointer rounded-md border px-3 text-[12.5px] font-medium hover:bg-track disabled:opacity-50 ${off ? "border-line-strong text-ink" : "border-danger-line text-danger-ink"}`}
                >
                  {off ? "Reactivate" : "Deactivate"}
                </button>
              )
            )}
            <span className="flex-1" />
            {dirty && (
              <button
                type="button"
                onClick={() => setDraft(initial)}
                disabled={pending}
                className="h-8 cursor-pointer rounded-md px-3 text-[12.5px] font-medium text-ink-muted hover:bg-track"
              >
                Discard
              </button>
            )}
            <button
              type="button"
              onClick={save}
              disabled={pending || !dirty}
              className="h-8 cursor-pointer rounded-md bg-accent px-3.5 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

function AccessRow({
  icon,
  label,
  meta,
  on,
  disabled,
  onToggle,
  last,
}: {
  icon: ReactNode;
  label: string;
  meta: string;
  on: boolean;
  disabled: boolean;
  onToggle: () => void;
  last?: boolean;
}) {
  return (
    <div
      className={`flex h-12 items-center gap-2.5 px-3 ${last ? "" : "border-b border-line"}`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="flex-none text-ink-muted"
      >
        {icon}
      </svg>
      <span className="flex flex-1 flex-col">
        <span>{label}</span>
        <span className="text-[11.5px] text-ink-subtle">{meta}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`${label} access`}
        disabled={disabled}
        onClick={onToggle}
        className={`relative h-6 w-10 flex-none rounded-full transition-colors duration-120 ${on ? "bg-accent" : "bg-line-strong"} ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
      >
        <span
          className={`absolute top-[3px] size-[18px] rounded-full bg-[#F2F5F7] transition-[left] duration-120 ease-out ${on ? "left-[19px]" : "left-[3px]"}`}
        />
      </button>
    </div>
  );
}

const LABEL = "text-xs font-medium text-ink-muted";
