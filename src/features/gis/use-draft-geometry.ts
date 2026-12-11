"use client";

import { useCallback, useMemo, useState } from "react";

import type { Boundary } from "@/lib/api";

import type { DraftBinding } from "./types";

type History = { past: (Boundary | null)[]; present: Boundary | null; future: (Boundary | null)[] };

const LIMIT = 100;

/** A boundary being drawn or edited, on an undo stack until it is saved. */
export function useDraftGeometry(initial: Boundary | null) {
  const [history, setHistory] = useState<History>({ past: [], present: initial, future: [] });

  const change = useCallback(
    (geometry: Boundary | null) =>
      setHistory(({ past, present }) => ({ past: [...past, present].slice(-LIMIT), present: geometry, future: [] })),
    [],
  );
  const undo = useCallback(
    () =>
      setHistory((h) =>
        h.past.length === 0 ? h : { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] },
      ),
    [],
  );
  const redo = useCallback(
    () =>
      setHistory((h) =>
        h.future.length === 0 ? h : { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) },
      ),
    [],
  );
  const reset = useCallback((geometry: Boundary | null) => setHistory({ past: [], present: geometry, future: [] }), []);

  const binding: DraftBinding = useMemo(
    () => ({
      geometry: history.present,
      change,
      undo,
      redo,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
    }),
    [history, change, undo, redo],
  );

  return { ...binding, binding, reset, dirty: history.past.length > 0 };
}
