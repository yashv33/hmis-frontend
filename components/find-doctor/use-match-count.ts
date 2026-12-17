"use client";

import { useEffect, useState } from "react";
import { countDoctors, type Criteria } from "@/lib/find-doctor/search";

/**
 * How many doctors a staged filter selection would show, for the panel's "N doctors match your
 * filters" line. Asks the backend (debounced) only while the panel is open; `null` while it is
 * counting or when the count could not be loaded.
 */
export function useMatchCount({ q, specialty, hospital }: Criteria, enabled: boolean): number | null {
  const key = JSON.stringify([q, specialty, hospital]);
  const [settled, setSettled] = useState<{ key: string; count: number | null } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      countDoctors({ q, specialty, hospital }, controller.signal).then(
        (count) => {
          if (!controller.signal.aborted) setSettled({ key, count });
        },
        () => {
          if (!controller.signal.aborted) setSettled({ key, count: null });
        },
      );
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, key, q, specialty, hospital]);

  return enabled && settled?.key === key ? settled.count : null;
}
