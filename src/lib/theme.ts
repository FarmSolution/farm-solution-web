"use client";

import { useSyncExternalStore } from "react";

import { LIGHT_QUERY, THEME_KEY as KEY } from "./theme-script";

export type ThemePreference = "light" | "dark" | "system";

const listeners = new Set<() => void>();

function stored(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function resolve(preference: ThemePreference) {
  if (preference !== "system") return preference;
  return matchMedia(LIGHT_QUERY).matches ? "light" : "dark";
}

function apply() {
  document.documentElement.dataset.theme = resolve(stored());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = matchMedia(LIGHT_QUERY);
  // "System" follows the OS while the page is open; another tab's choice applies here too.
  const onChange = () => {
    apply();
    listener();
  };
  const onStorage = (event: StorageEvent) => event.key === KEY && onChange();
  media.addEventListener("change", onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function setThemePreference(preference: ThemePreference) {
  try {
    if (preference === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, preference);
  } catch {
    // Private mode without storage: the choice still applies until the page closes.
  }
  document.documentElement.dataset.theme = resolve(preference);
  for (const listener of listeners) listener();
}

export function useThemePreference() {
  return useSyncExternalStore(subscribe, stored, () => "system" as const);
}
