"use client";

import { useCallback, useState } from "react";

import { Toast } from "@/components/app/toast";
import type { FarmRole, MachineSummary } from "@/lib/api";

import { AddMachineDialog } from "./add-machine-dialog";
import {
  GROUPS,
  MACHINE_TYPE_ICONS,
  MACHINE_TYPE_LABELS,
  meterOf,
  sizeOf,
  STATUS_BADGES,
  STATUS_ICONS,
  statusText,
  type Group,
} from "./machine-labels";
import { MachinePanel } from "./machine-panel";

export type Person = { id: number; name: string };

export function MachineFleet({
  farm,
  seasonName,
  myRole,
  machines,
  people,
}: {
  farm: { id: number; timezone: string };
  seasonName: string | null;
  myRole: FarmRole;
  machines: MachineSummary[];
  people: Person[];
}) {
  const [selectedId, setSelectedId] = useState<number | null>(
    machines[0]?.id ?? null,
  );
  const [group, setGroup] = useState<Group>("all");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const canManage = myRole === "owner" || myRole === "manager";
  const names = new Map(people.map((person) => [person.id, person.name]));
  const needle = query.trim().toLowerCase();
  const shows = GROUPS.find((candidate) => candidate.key === group)!.shows;
  const visible = machines.filter(
    (machine) =>
      shows(machine) &&
      (!needle ||
        [machine.name, machine.make, machine.model, machine.registration]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  const selected = machines.find((machine) => machine.id === selectedId);
  const count = (status: MachineSummary["status"]) =>
    machines.filter((machine) => machine.status === status).length;

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-col gap-3 border-b border-line px-5 pt-[18px] pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="min-w-[240px] flex-1">
              <h1 className="text-xl leading-[26px] font-semibold tracking-[-0.01em]">
                Machinery
              </h1>
              <p className="mt-0.5 text-[12.5px] text-ink-subtle">
                Tractors, implements and vehicles. Operators pick from this list
                when they log an event.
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
                Add machine
              </button>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
            <Stat label="Machines" value={machines.length} />
            <Stat
              label="In use now"
              value={count("in_use")}
              className="text-[#8FB7DC]"
            />
            <Stat
              label="Service due"
              value={count("service_due")}
              className="text-warning-ink"
            />
            <Stat
              label="Out of service"
              value={count("out_of_service")}
              className="text-danger-ink"
            />
          </dl>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-[30px] w-[220px] items-center gap-2 rounded-md border border-line bg-sunken px-2 text-ink-subtle focus-within:border-focus">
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
                aria-label="Search machines"
                placeholder="Name, model or plate"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink placeholder:text-ink-subtle focus:outline-none"
              />
            </label>
            {GROUPS.map((candidate) => (
              <button
                key={candidate.key}
                type="button"
                aria-pressed={group === candidate.key}
                onClick={() => setGroup(candidate.key)}
                className={`h-7 cursor-pointer rounded px-2.5 text-xs ${
                  group === candidate.key
                    ? "bg-accent-soft font-medium text-accent-soft-ink"
                    : "border border-line text-ink-muted hover:text-ink"
                }`}
              >
                {candidate.label}
                <span className="ml-[5px] text-ink-subtle tabular-nums">
                  {machines.filter(candidate.shows).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {visible.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <p className="font-semibold">
                {machines.length === 0
                  ? "No machines yet"
                  : "No machines match"}
              </p>
              <p className="max-w-[340px] text-[12.5px] text-ink-subtle">
                {machines.length === 0
                  ? "Add your tractors, implements and vehicles so operators can pick them when they log work."
                  : "Try another name, or another group."}
              </p>
              {machines.length === 0 && canManage && (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="mt-1 h-7 cursor-pointer rounded-md bg-accent px-2.5 text-xs font-semibold text-on-accent hover:bg-accent-hover"
                >
                  Add machine
                </button>
              )}
            </div>
          ) : (
            <table className="w-full min-w-[760px] border-separate border-spacing-0 text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="[&>th]:h-8 [&>th]:border-b [&>th]:border-line [&>th]:bg-sunken [&>th]:px-2.5 [&>th]:text-left [&>th]:text-[11.5px] [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-ink-subtle">
                  <th scope="col" className="w-[30%]">
                    Machine
                  </th>
                  <th scope="col" className="w-[14%]">
                    Type
                  </th>
                  <th scope="col" className="w-[13%]">
                    Plate · serial
                  </th>
                  <th scope="col" className="w-[11%] !text-right">
                    Hours · km
                  </th>
                  <th scope="col" className="w-[14%]">
                    Usual operator
                  </th>
                  <th scope="col" className="w-[18%]">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((machine) => {
                  const current = machine.id === selected?.id;
                  const cell =
                    "h-12 border-b border-line-soft px-2.5 whitespace-nowrap";
                  return (
                    <tr
                      key={machine.id}
                      onClick={() => setSelectedId(machine.id)}
                      className={`cursor-pointer ${current ? "[&>td]:bg-track [&>td:first-child]:shadow-[inset_2px_0_0_var(--color-accent)]" : "hover:[&>td]:bg-selected"}`}
                    >
                      <td className={cell}>
                        <span className="flex items-center gap-2.5">
                          <span className="flex size-8 flex-none items-center justify-center rounded-md bg-track text-ink-muted">
                            <MachineIcon type={machine.machine_type} />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedId(machine.id);
                              }}
                              aria-current={current || undefined}
                              className="cursor-pointer truncate text-left font-medium"
                            >
                              {machine.name}
                            </button>
                            <span className="text-[11.5px] text-ink-subtle tabular-nums">
                              {sizeOf(machine) || " "}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className={cell}>
                        {MACHINE_TYPE_LABELS[machine.machine_type]}
                      </td>
                      <td
                        className={`${cell} font-mono text-[11.5px] text-ink-muted`}
                      >
                        {machine.registration ?? machine.serial_number ?? "—"}
                      </td>
                      <td className={`${cell} text-right tabular-nums`}>
                        {meterOf(machine)}
                      </td>
                      <td className={`${cell} text-ink-muted`}>
                        <span className="block max-w-[150px] truncate">
                          {machine.operator_ids
                            .map((id) => names.get(id))
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </span>
                      </td>
                      <td className={cell}>
                        <span
                          className={`inline-flex h-[22px] items-center gap-[5px] rounded px-[7px] text-[11.5px] font-medium ${STATUS_BADGES[machine.status]}`}
                        >
                          <svg
                            width="11"
                            height="11"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d={STATUS_ICONS[machine.status]} />
                          </svg>
                          {statusText(machine)}
                        </span>
                        {!machine.in_app && (
                          <span className="ml-1.5 text-[11px] text-ink-subtle">
                            Hidden in app
                          </span>
                        )}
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
        <MachinePanel
          key={selected.id}
          farm={farm}
          seasonName={seasonName}
          machine={selected}
          machines={machines}
          people={people}
          canManage={canManage}
          canLogService={canManage || myRole === "operator"}
          onDone={(message, gone) => {
            if (gone) setSelectedId(null);
            setToast(message);
          }}
        />
      ) : (
        <aside
          aria-label="Machine details"
          className="hidden w-[400px] flex-none flex-col items-center justify-center gap-2 border-l border-line bg-raised p-6 text-center lg:flex"
        >
          <p className="font-semibold">No machine selected</p>
          <p className="text-[12.5px] text-ink-subtle">
            Pick one from the list to see its service and who drives it.
          </p>
        </aside>
      )}

      {adding && (
        <AddMachineDialog
          farmId={farm.id}
          onClose={() => setAdding(false)}
          onAdded={(machine) => {
            setAdding(false);
            setGroup("all");
            setQuery("");
            setSelectedId(machine.id);
            setToast(
              `${machine.name} added${machine.in_app ? " · visible in the operator app" : ""}`,
            );
          }}
        />
      )}

      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}

function Stat({
  label,
  value,
  className = "",
}: {
  label: string;
  value: number;
  className?: string;
}) {
  return (
    <div className="bg-sunken px-3 py-2">
      <dt className="text-[11.5px] text-ink-subtle">{label}</dt>
      <dd className={`text-base font-semibold tabular-nums ${className}`}>
        {value}
      </dd>
    </div>
  );
}

export function MachineIcon({
  type,
  size = 18,
}: {
  type: MachineSummary["machine_type"];
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={MACHINE_TYPE_ICONS[type]} />
    </svg>
  );
}
