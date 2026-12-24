"use client";

import { useSyncExternalStore } from "react";

/**
 * Remembers the Edmonton date (YYYY-MM-DD) on which staff last printed, downloaded or sent
 * the daily report, so the kiosk can show a gentle end-of-day reminder until it's done.
 */
const KEY = "erc.closeout.v1";
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Record that today's daily closeout (print / CSV / send) was done. Never throws. */
export function markCloseoutDone(todayKey: string) {
  try {
    window.localStorage.setItem(KEY, todayKey);
  } catch {
    // Storage full or unavailable: the reminder just stays visible, which is harmless.
  }
  listeners.forEach((l) => l());
}

/** The date key of the last daily closeout, or null (also during server rendering). */
export function useLastCloseout(): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
