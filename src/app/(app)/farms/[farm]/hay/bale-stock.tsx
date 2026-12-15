"use client";

import { useState, useTransition } from "react";

import { addStore, deleteStore, moveBales, renameStore } from "@/actions/hay";
import type { BaleLot, BaleStock, Farm } from "@/lib/api";

import {
  BUTTON,
  ErrorLine,
  HayDialog,
  INPUT,
  NumberInput,
  PRIMARY,
} from "./hay-dialog";
import {
  baleQuality,
  formatTonnes,
  PRODUCT_LABELS,
  shortDay,
} from "./hay-labels";

type Move = { lot: BaleLot; kind: "fed" | "counted" };

const CELL = "border-b border-line-soft px-3 py-2";

export function BaleStockSection({
  farm,
  stock,
  canManage,
  canMove,
  onDone,
}: {
  farm: Farm;
  stock: BaleStock;
  canManage: boolean;
  canMove: boolean;
  onDone: (message: string) => void;
}) {
  const [move, setMove] = useState<Move | null>(null);
  const [managing, setManaging] = useState(false);
  const lots = [...stock.lots].sort(
    (a, b) =>
      a.store_name.localeCompare(b.store_name) ||
      (b.cut_on ?? "").localeCompare(a.cut_on ?? ""),
  );

  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-sm font-semibold">Bales in stock</h2>
        <span className="text-[11.5px] text-ink-subtle">
          Hauled bales land here; feeding takes them out.
        </span>
        {canManage && (
          <button
            type="button"
            onClick={() => setManaging(true)}
            className={BUTTON}
          >
            Stores
          </button>
        )}
      </div>

      {lots.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-[12.5px] text-ink-subtle">
          {stock.stores.length === 0
            ? "Add a store, such as a barn or a stack yard, and bales from hauled cuts are counted into it."
            : "No bales in stock. They show up once a cut with a store is hauled."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[720px] border-collapse text-left text-[12.5px] tabular-nums">
            <thead className="bg-head text-[11.5px] text-ink-subtle">
              <tr>
                <th className={`${CELL} font-medium`}>Where</th>
                <th className={`${CELL} font-medium`}>What</th>
                <th className={`${CELL} font-medium`}>From</th>
                <th className={`${CELL} text-right font-medium`}>Bales</th>
                <th className={`${CELL} text-right font-medium`}>Avg kg</th>
                <th className={`${CELL} text-right font-medium`}>Tonnes</th>
                <th className={`${CELL} font-medium`}>Quality</th>
                {canMove && (
                  <th className={CELL}>
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {lots.map((lot) => {
                const quality = baleQuality(
                  lot.baled_moisture,
                  lot.product,
                  farm,
                );
                return (
                  <tr key={`${lot.bale_store_id}-${lot.hay_cut_id}`}>
                    <td className={`${CELL} font-medium`}>{lot.store_name}</td>
                    <td className={CELL}>
                      {lot.product ? PRODUCT_LABELS[lot.product] : "Bales"}
                      {lot.crop_name && (
                        <span className="text-ink-subtle">
                          {" "}
                          · {lot.crop_name}
                        </span>
                      )}
                    </td>
                    <td className={CELL}>
                      {lot.field_name
                        ? `${lot.field_name} · cut ${lot.cut_number}`
                        : "Counted in"}
                      {lot.cut_on && (
                        <span className="text-ink-subtle">
                          {" "}
                          · {shortDay(lot.cut_on)}
                        </span>
                      )}
                    </td>
                    <td className={`${CELL} text-right font-semibold`}>
                      {lot.bales}
                    </td>
                    <td className={`${CELL} text-right`}>
                      {lot.bale_weight_kg ?? "—"}
                    </td>
                    <td className={`${CELL} text-right`}>
                      {formatTonnes(lot.tonnes)}
                    </td>
                    <td className={CELL}>
                      <span
                        className={
                          quality.tone === "good"
                            ? "text-accent-soft-ink"
                            : quality.tone === "warn"
                              ? "text-warning-ink"
                              : "text-ink-subtle"
                        }
                      >
                        {quality.label}
                      </span>
                      {lot.last_count && (
                        <span className="block text-[11px] text-ink-subtle">
                          Counted {shortDay(lot.last_count.counted_on)}
                          {lot.last_count.counted_by &&
                            ` by ${lot.last_count.counted_by}`}
                        </span>
                      )}
                    </td>
                    {canMove && (
                      <td className={`${CELL} text-right whitespace-nowrap`}>
                        <button
                          type="button"
                          onClick={() => setMove({ lot, kind: "fed" })}
                          className="cursor-pointer rounded px-2 py-1 text-accent-soft-ink hover:bg-selected"
                        >
                          Feed
                        </button>
                        <button
                          type="button"
                          onClick={() => setMove({ lot, kind: "counted" })}
                          className="cursor-pointer rounded px-2 py-1 text-ink-muted hover:bg-selected"
                        >
                          Count
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {move && (
        <MoveDialog
          key={`${move.kind}-${move.lot.bale_store_id}-${move.lot.hay_cut_id}`}
          farmId={farm.id}
          move={move}
          onClose={() => setMove(null)}
          onMoved={(message) => {
            setMove(null);
            onDone(message);
          }}
        />
      )}
      {managing && (
        <StoresDialog
          farmId={farm.id}
          stock={stock}
          onClose={() => setManaging(false)}
        />
      )}
    </section>
  );
}

function MoveDialog({
  farmId,
  move,
  onClose,
  onMoved,
}: {
  farmId: number;
  move: Move;
  onClose: () => void;
  onMoved: (message: string) => void;
}) {
  const { lot, kind } = move;
  const feeding = kind === "fed";
  const [bales, setBales] = useState(feeding ? "1" : String(lot.bales));
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const what = lot.field_name
    ? `${lot.field_name} cut ${lot.cut_number}`
    : "these bales";

  const submit = () =>
    startTransition(async () => {
      setError(undefined);
      setMessage(null);
      const count = Number(bales);
      if (!Number.isInteger(count) || count < 0) {
        setError("Enter a whole number of bales.");
        return;
      }
      const result = await moveBales(farmId, {
        kind,
        bale_store_id: lot.bale_store_id,
        hay_cut_id: lot.hay_cut_id,
        bales: count,
        notes: notes.trim() || null,
      });
      if (result.ok) {
        onMoved(
          feeding
            ? `${count} ${count === 1 ? "bale" : "bales"} of ${what} fed`
            : `${lot.store_name} counted: ${count} bales of ${what}`,
        );
      } else {
        setError(result.errors?.bales?.[0]);
        setMessage(
          result.errors?.bales
            ? null
            : (result.message ?? "Not saved. Try again."),
        );
      }
    });

  return (
    <HayDialog
      title={feeding ? "Feed bales" : "Count bales"}
      width={400}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" onClick={onClose} className={BUTTON}>
            Cancel
          </button>
          <button type="submit" disabled={pending} className={PRIMARY}>
            {pending ? "Saving…" : feeding ? "Take out" : "Set stock"}
          </button>
        </>
      }
    >
      <p className="text-[12.5px] text-ink-muted">
        {lot.store_name} holds {lot.bales} bales of {what}.
        {!feeding && " Enter how many are there now; the difference is logged."}
      </p>
      <NumberInput
        label={feeding ? "Bales fed" : "Bales counted"}
        value={bales}
        onChange={setBales}
        error={error}
      />
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="bale-move-notes"
          className="text-xs font-medium text-ink-muted"
        >
          Notes · optional
        </label>
        <input
          id="bale-move-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={INPUT}
        />
      </div>
      <ErrorLine message={message} />
    </HayDialog>
  );
}

function StoresDialog({
  farmId,
  stock,
  onClose,
}: {
  farmId: number;
  stock: BaleStock;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<{ ok: boolean; message?: string }>) =>
    startTransition(async () => {
      setMessage(null);
      const result = await action();
      if (!result.ok) setMessage(result.message ?? "Not saved. Try again.");
    });

  const add = () => {
    if (!name.trim()) return;
    run(async () => {
      const result = await addStore(farmId, name.trim());
      if (result.ok) setName("");
      return result;
    });
  };

  return (
    <HayDialog
      title="Bale stores"
      width={440}
      onClose={onClose}
      onSubmit={add}
      footer={
        <button type="button" onClick={onClose} className={BUTTON}>
          Done
        </button>
      }
    >
      <ul className="flex flex-col">
        {stock.stores.length === 0 && (
          <li className="text-[12.5px] text-ink-subtle">No stores yet.</li>
        )}
        {stock.stores.map((store) => (
          <li
            key={store.id}
            className="flex items-center gap-2 border-b border-line-soft py-1.5 text-[12.5px] last:border-b-0"
          >
            {renaming?.id === store.id ? (
              <>
                <input
                  aria-label={`New name for ${store.name}`}
                  value={renaming.name}
                  autoFocus
                  onChange={(event) =>
                    setRenaming({ id: store.id, name: event.target.value })
                  }
                  className={`${INPUT} flex-1`}
                />
                <button
                  type="button"
                  disabled={pending || !renaming.name.trim()}
                  onClick={() =>
                    run(async () => {
                      const result = await renameStore(
                        farmId,
                        store.id,
                        renaming.name.trim(),
                      );
                      if (result.ok) setRenaming(null);
                      return result;
                    })
                  }
                  className={PRIMARY}
                >
                  Save
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 font-medium">{store.name}</span>
                <span className="text-ink-subtle tabular-nums">
                  {store.bales} bales
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRenaming({ id: store.id, name: store.name })
                  }
                  className="cursor-pointer rounded px-2 py-1 text-ink-muted hover:bg-selected"
                >
                  Rename
                </button>
                <button
                  type="button"
                  disabled={pending || store.bales !== 0}
                  title={
                    store.bales !== 0
                      ? "Only an empty store can be deleted"
                      : undefined
                  }
                  onClick={() => run(() => deleteStore(farmId, store.id))}
                  className="cursor-pointer rounded px-2 py-1 text-danger-ink hover:bg-danger-bg disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  Delete
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <div className="flex items-end gap-2">
        <div className="flex flex-1 flex-col gap-1.5">
          <label
            htmlFor="new-bale-store"
            className="text-xs font-medium text-ink-muted"
          >
            New store
          </label>
          <input
            id="new-bale-store"
            value={name}
            placeholder="Hay barn"
            onChange={(event) => setName(event.target.value)}
            className={INPUT}
          />
        </div>
        <button
          type="submit"
          disabled={pending || !name.trim()}
          className={PRIMARY}
        >
          Add
        </button>
      </div>
      <ErrorLine message={message} />
    </HayDialog>
  );
}
