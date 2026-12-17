"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";

/**
 * Whole-second countdown from `seconds` to 0, restartable. It is driven by a
 * deadline rather than by counting ticks, so it stays accurate in background tabs.
 */
export function useCountdown(seconds: number) {
  // `null` is "a run has just begun": the full `seconds` show until the first tick, whatever they
  // are by then (a restart must not carry a length from before the new one arrived).
  const [left, setLeft] = useState<number | null>(null);
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    const deadline = Date.now() + seconds * 1000;
    const timer = setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(next);
      if (next === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [seconds, epoch]);

  // A page that is left is hidden, not unmounted, and its countdown starts over when it is shown
  // again: it must not show the old run's time in the meantime.
  useLayoutEffect(() => {
    return () => setLeft(null);
  }, []);

  const restart = useCallback(() => {
    setLeft(null);
    setEpoch((value) => value + 1);
  }, []);

  const remaining = left ?? seconds;
  return { remaining, ready: remaining === 0, restart };
}

/** 30 → "00:30" */
export function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
