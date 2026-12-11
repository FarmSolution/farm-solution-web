"use client";

import { useCallback, useState } from "react";

/** useState backed by localStorage. Only use inside client-only trees (the map never renders on the server). */
export function usePersistentState<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored === null ? fallback : (JSON.parse(stored) as T);
    } catch {
      return fallback;
    }
  });

  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage can be unavailable (private mode, quota); the choice then lasts for this visit only.
      }
    },
    [key],
  );

  return [value, set] as const;
}
