"use client";

import { useEffect, useEffectEvent, useState } from "react";

export type RequestState<T> = {
  data: T | null;
  /** The error a failed request rejected with. */
  error: unknown;
  /** True from the moment `key` changes until the answer for it arrives. */
  loading: boolean;
  failed: boolean;
  /** Asks again (a new attempt of the same key). */
  retry: () => void;
};

/**
 * Loads something from the backend whenever `key` changes (a `null` key means "not yet": nothing
 * is requested). The answer for an older key is never shown for a newer one, a request that is no
 * longer wanted is aborted, and no state is set synchronously inside the effect — `loading` is
 * derived from whether the last settled answer belongs to the current key.
 *
 * `load` may close over anything: it is read through an effect event, so only `key` decides when
 * to refetch (put everything `load` depends on into `key`).
 */
export function useRequest<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>): RequestState<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ key: string; data: T | null; error: unknown } | null>(null);
  const requestKey = key === null ? null : `${key}|${attempt}`;
  const run = useEffectEvent(load);

  useEffect(() => {
    if (requestKey === null) return;
    const controller = new AbortController();
    run(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setSettled({ key: requestKey, data, error: null });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setSettled({ key: requestKey, data: null, error: error ?? new Error("failed") });
      },
    );
    return () => controller.abort();
  }, [requestKey]);

  const current = settled && settled.key === requestKey ? settled : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: requestKey !== null && current === null,
    failed: current !== null && current.error !== null,
    retry: () => setAttempt((n) => n + 1),
  };
}
