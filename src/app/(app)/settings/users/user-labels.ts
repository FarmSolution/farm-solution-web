import type { Device, FarmRole, Invitation, Member } from "@/lib/api";

export const ROLE_LABELS: Record<FarmRole, string> = {
  owner: "Owner",
  manager: "Manager",
  operator: "Operator",
  viewer: "Viewer",
};

export const ROLE_DESCRIPTIONS: Record<FarmRole, string> = {
  owner: "Everything, including users and farm settings",
  manager: "Plan work, edit fields and crops, add users",
  operator: "Own tasks on map and agenda; log and complete events",
  viewer: "Read-only: map, fields, history and reports",
};

export const ROLE_AVATARS: Record<FarmRole, string> = {
  owner: "bg-accent-soft text-accent-soft-ink",
  manager: "bg-[#1F3347] text-[#8FB7DC]",
  operator: "bg-[#3A332C] text-[#D9B996]",
  viewer: "bg-neutral-soft text-neutral-ink",
};

export type PersonStatus = "active" | "invited" | "off";

export const STATUS_LABELS: Record<PersonStatus, string> = {
  active: "Active",
  invited: "Invited",
  off: "Deactivated",
};

export const STATUS_BADGES: Record<PersonStatus, string> = {
  active: "bg-accent-soft text-accent-soft-ink",
  invited: "bg-warning-soft text-warning-ink",
  off: "bg-neutral-soft text-neutral-ink",
};

/** A row of the users table: a member of the farm, or someone invited to join it. */
export type Person = {
  key: string;
  name: string;
  email: string;
  phone: string | null;
  role: FarmRole;
  web: boolean;
  app: boolean;
  status: PersonStatus;
  devices: Device[];
  lastActiveAt: string | null;
} & (
  | { kind: "member"; member: Member }
  | { kind: "invitation"; invitation: Invitation }
);

export function peopleOf(members: Member[], invitations: Invitation[]) {
  const people: Person[] = members.map((member) => ({
    kind: "member",
    key: `member-${member.id}`,
    member,
    name: member.user.name,
    email: member.user.email,
    phone: member.user.phone,
    role: member.role,
    web: member.web_access,
    app: member.app_access,
    status: member.deactivated_at ? "off" : "active",
    devices: member.devices,
    lastActiveAt: member.last_active_at,
  }));
  return people.concat(
    invitations.map((invitation) => ({
      kind: "invitation",
      key: `invitation-${invitation.id}`,
      invitation,
      name: invitation.name,
      email: invitation.email,
      phone: invitation.phone,
      role: invitation.role,
      web: invitation.web_access,
      app: invitation.app_access,
      status: "invited",
      devices: [],
      lastActiveAt: null,
    })),
  );
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const letters =
    words.length > 1 ? words[0][0] + words[words.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

/** "Today 14:05", "Yesterday 08:12" or "15 Oct", in the farm's time zone. */
export function formatMoment(iso: string, timeZone: string) {
  const at = new Date(iso);
  const day = (date: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(at);
  const now = new Date();
  if (day(at) === day(now)) return `Today ${time}`;
  if (day(at) === day(new Date(now.getTime() - 86_400_000)))
    return `Yesterday ${time}`;
  return formatDay(iso, timeZone);
}

export function formatDay(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "short",
    year:
      new Date(iso).getFullYear() === new Date().getFullYear()
        ? undefined
        : "numeric",
  }).format(new Date(iso));
}

export function lastActive(person: Person, timeZone: string) {
  if (person.kind === "invitation")
    return `Invited ${formatDay(person.invitation.created_at, timeZone)}`;
  if (person.member.deactivated_at)
    return `Off since ${formatDay(person.member.deactivated_at, timeZone)}`;
  const latest = [...person.devices]
    .filter((device) => device.last_used_at)
    .sort((a, b) => b.last_used_at!.localeCompare(a.last_used_at!))[0];
  if (!latest?.last_used_at) return "Never signed in";
  return `${formatMoment(latest.last_used_at, timeZone)} · ${latest.client}`;
}
