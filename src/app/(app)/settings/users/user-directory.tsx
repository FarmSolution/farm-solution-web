"use client";

import { useCallback, useMemo, useState } from "react";

import { Toast } from "@/components/app/toast";
import type { FarmRole, Invitation, Member } from "@/lib/api";

import { AddUserDialog } from "./add-user-dialog";
import { UserPanel } from "./user-panel";
import {
  initials,
  lastActive,
  peopleOf,
  ROLE_AVATARS,
  ROLE_LABELS,
  STATUS_BADGES,
  STATUS_LABELS,
  type Person,
} from "./user-labels";

const TABS = [
  { key: "all", label: "All", shows: () => true },
  {
    key: "operators",
    label: "Operators",
    shows: (person: Person) =>
      person.role === "operator" && person.status !== "off",
  },
  {
    key: "managers",
    label: "Managers",
    shows: (person: Person) =>
      (person.role === "manager" || person.role === "owner") &&
      person.status !== "off",
  },
  {
    key: "invited",
    label: "Invited",
    shows: (person: Person) => person.status === "invited",
  },
  {
    key: "off",
    label: "Deactivated",
    shows: (person: Person) => person.status === "off",
  },
] as const;

type Tab = (typeof TABS)[number]["key"];

export function UserDirectory({
  farm,
  myRole,
  myUserId,
  members,
  invitations,
  machines,
}: {
  farm: { id: number; timezone: string };
  myRole: FarmRole;
  myUserId: number;
  members: Member[];
  invitations: Invitation[];
  machines: { id: number; name: string; operatorIds: number[] }[];
}) {
  const people = useMemo(
    () => peopleOf(members, invitations),
    [members, invitations],
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(
    () =>
      people.find(
        (person) =>
          person.kind === "member" && person.member.user_id !== myUserId,
      )?.key ??
      people[0]?.key ??
      null,
  );
  // Someone just added, selected once the refreshed list includes them.
  const [addedEmail, setAddedEmail] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const canManage = myRole === "owner" || myRole === "manager";
  const needle = query.trim().toLowerCase();
  const shows = TABS.find((candidate) => candidate.key === tab)!.shows;
  const visible = people.filter(
    (person) =>
      shows(person) &&
      (!needle ||
        `${person.name} ${person.email}`.toLowerCase().includes(needle)),
  );
  const selected =
    (addedEmail && people.find((person) => person.email === addedEmail)) ||
    people.find((person) => person.key === selectedKey) ||
    null;
  const select = (key: string) => {
    setAddedEmail(null);
    setSelectedKey(key);
  };

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-col gap-3 border-b border-line px-5 pt-[18px] pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="min-w-[240px] flex-1">
              <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
                Users and operators
              </h1>
              <p className="mt-0.5 text-[12.5px] text-ink-subtle">
                People who can sign in to this farm on the website and in the
                operator app.
              </p>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-accent px-3 text-[12.5px] font-semibold text-on-accent hover:bg-accent-hover"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M12 5v14" />
                </svg>
                Add user
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-[30px] w-[240px] items-center gap-2 rounded-md border border-line bg-sunken px-2 text-ink-subtle focus-within:border-focus">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                aria-label="Search users"
                placeholder="Search name or email"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink placeholder:text-ink-subtle focus:outline-none"
              />
            </label>
            <div
              role="tablist"
              aria-label="Filter users"
              className="flex gap-0.5 rounded-md border border-line bg-sunken p-0.5"
            >
              {TABS.map((candidate) => (
                <button
                  key={candidate.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === candidate.key}
                  onClick={() => setTab(candidate.key)}
                  className={`h-6 cursor-pointer rounded px-[9px] text-xs font-medium ${
                    tab === candidate.key
                      ? "bg-track text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {candidate.label}
                  <span className="ml-[5px] text-ink-subtle tabular-nums">
                    {people.filter(candidate.shows).length}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {visible.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <p className="font-semibold">
                {needle ? "Nobody matches that search" : "Nobody here"}
              </p>
              <p className="max-w-[340px] text-[12.5px] text-ink-subtle">
                {needle
                  ? "Try another name or email address."
                  : "People show up here once they are added to the farm."}
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[720px] border-separate border-spacing-0 text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="[&>th]:h-8 [&>th]:border-b [&>th]:border-line [&>th]:bg-sunken [&>th]:px-2.5 [&>th]:text-left [&>th]:text-[11.5px] [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-ink-subtle">
                  <th scope="col" className="w-[32%]">
                    Name
                  </th>
                  <th scope="col" className="w-[12%]">
                    Role
                  </th>
                  <th scope="col" className="w-[14%]">
                    Signs in on
                  </th>
                  <th scope="col" className="w-[14%]">
                    Devices
                  </th>
                  <th scope="col" className="w-[16%]">
                    Last active
                  </th>
                  <th scope="col" className="w-[12%]">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((person) => {
                  const current = person.key === selected?.key;
                  const off = person.status === "off";
                  const cell =
                    "h-[52px] border-b border-line-soft px-2.5 whitespace-nowrap";
                  return (
                    <tr
                      key={person.key}
                      onClick={() => select(person.key)}
                      className={`cursor-pointer ${current ? "[&>td]:bg-track [&>td:first-child]:shadow-[inset_2px_0_0_var(--color-accent)]" : "hover:[&>td]:bg-selected"}`}
                    >
                      <td className={cell}>
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`flex size-[30px] flex-none items-center justify-center rounded-full text-[11.5px] font-semibold ${off ? "bg-neutral-soft text-ink-subtle" : ROLE_AVATARS[person.role]}`}
                          >
                            {initials(person.name)}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                select(person.key);
                              }}
                              aria-current={current || undefined}
                              className={`cursor-pointer text-left font-medium ${off ? "text-ink-subtle" : ""}`}
                            >
                              {person.name}
                              {person.kind === "member" &&
                                person.member.user_id === myUserId && (
                                  <span className="ml-1.5 font-normal text-ink-subtle">
                                    (you)
                                  </span>
                                )}
                            </button>
                            <span className="truncate text-[11.5px] text-ink-subtle">
                              {person.email}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className={`${cell} ${off ? "text-ink-subtle" : ""}`}>
                        {ROLE_LABELS[person.role]}
                      </td>
                      <td className={cell}>
                        <span className="flex gap-1">
                          <AccessChip label="Web" on={person.web} />
                          <AccessChip label="App" on={person.app} />
                        </span>
                      </td>
                      <td className={`${cell} text-ink-muted`}>
                        <span className="block max-w-[170px] truncate">
                          {person.devices.length
                            ? person.devices
                                .map((device) => device.name)
                                .join(", ")
                            : "—"}
                        </span>
                      </td>
                      <td
                        className={`${cell} text-ink-muted tabular-nums`}
                        suppressHydrationWarning
                      >
                        {lastActive(person, farm.timezone)}
                      </td>
                      <td className={cell}>
                        <span
                          className={`inline-flex h-5 items-center rounded px-[7px] text-[11.5px] font-medium ${STATUS_BADGES[person.status]}`}
                        >
                          {STATUS_LABELS[person.status]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {selected ? (
        <UserPanel
          key={selected.key}
          farm={farm}
          person={selected}
          usualMachines={
            selected.kind === "member"
              ? machines
                  .filter((machine) =>
                    machine.operatorIds.includes(selected.member.user_id),
                  )
                  .map((machine) => machine.name)
              : []
          }
          myRole={myRole}
          isMe={
            selected.kind === "member" && selected.member.user_id === myUserId
          }
          onDone={(message, gone) => {
            if (gone) {
              setAddedEmail(null);
              setSelectedKey(null);
            }
            setToast(message);
          }}
        />
      ) : (
        <aside
          aria-label="User details"
          className="hidden w-[380px] flex-none flex-col items-center justify-center gap-2 border-l border-line bg-raised p-6 text-center lg:flex"
        >
          <p className="font-semibold">No one selected</p>
          <p className="text-[12.5px] text-ink-subtle">
            Pick someone from the list to change their role and access.
          </p>
        </aside>
      )}

      {adding && (
        <AddUserDialog
          farmId={farm.id}
          canAddOwners={myRole === "owner"}
          onClose={() => setAdding(false)}
          onAdded={(message, email) => {
            setAdding(false);
            setToast(message);
            setTab("all");
            setQuery("");
            setAddedEmail(email);
          }}
        />
      )}

      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}

function AccessChip({ label, on }: { label: string; on: boolean }) {
  return (
    <span
      className={`inline-flex h-5 items-center rounded px-1.5 text-[11px] font-medium ${
        on
          ? "border border-line-strong bg-track text-ink"
          : "border border-dashed border-line text-disabled-ink line-through"
      }`}
    >
      <span className="sr-only">{on ? "Can sign in on " : "No "}</span>
      {label}
    </span>
  );
}
