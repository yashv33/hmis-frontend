"use client";

import { useEffect, useState } from "react";
import { parseQuery } from "@/lib/find-doctor/query";
import { searchDoctors, type SearchResult } from "@/lib/find-doctor/search";

type Settled = { key: string; result: SearchResult | null };

/**
 * Runs `GET /doctors` for a serialized query and exposes loading / error / result.
 * `loading` is derived — it is true whenever the latest settled response belongs to a
 * different request than the one now being asked for — so no state is set synchronously
 * inside the effect. A request that is no longer wanted is aborted.
 */
export function useDoctorResults(queryString: string) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);
  const requestKey = `${queryString}|${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    const query = parseQuery(new URLSearchParams(queryString));
    searchDoctors(query, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setSettled({ key: requestKey, result });
      },
      () => {
        if (!controller.signal.aborted) setSettled({ key: requestKey, result: null });
      },
    );
    return () => controller.abort();
  }, [queryString, requestKey]);

  const loading = settled?.key !== requestKey;
  return {
    loading,
    result: loading ? null : settled.result,
    failed: !loading && settled.result === null,
    retry: () => setAttempt((n) => n + 1),
  };
}
