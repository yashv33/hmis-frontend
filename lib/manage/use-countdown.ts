"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Whole seconds left until `deadline` (epoch ms; 0 = none). It follows the deadline rather than
 * counting ticks, so it stays right in a background tab and after a refresh, and it stops ticking
 * once it reaches 0.
 */
export function useSecondsUntil(deadline: number): number {
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!deadline || deadline <= Date.now()) return () => {};
      const timer = setInterval(() => {
        notify();
        if (Date.now() >= deadline) clearInterval(timer);
      }, 250);
      return () => clearInterval(timer);
    },
    [deadline],
  );
  return useSyncExternalStore(
    subscribe,
    () => (deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : 0),
    () => 0,
  );
}
