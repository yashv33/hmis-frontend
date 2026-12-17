"use client";

import { useEffect, useState } from "react";
import { fetchHospitals, fetchSpecialties } from "./directory";
import type { HospitalDto, SpecialtyDto } from "./types";

/**
 * Reference data that does not change while the tab is open (hospitals, specialties) is fetched once
 * and shared: every screen that asks gets the cached answer. A failed load is not cached, so
 * `retry()` (or the next screen) asks again.
 */
const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

function loadOnce<T>(key: string, load: (signal?: AbortSignal) => Promise<T>): Promise<T> {
  if (cache.has(key)) return Promise.resolve(cache.get(key) as T);
  let pending = inflight.get(key) as Promise<T> | undefined;
  if (!pending) {
    pending = load()
      .then((data) => {
        cache.set(key, data);
        return data;
      })
      .finally(() => {
        inflight.delete(key);
      });
    inflight.set(key, pending);
  }
  return pending;
}

export type Resource<T> = {
  data: T | null;
  loading: boolean;
  failed: boolean;
  retry: () => void;
};

/** `load` must be a stable function (declared at module level). */
function useCachedResource<T>(key: string, load: (signal?: AbortSignal) => Promise<T>): Resource<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ key: string; data: T | null } | null>(null);
  const requestKey = `${key}|${attempt}`;

  useEffect(() => {
    let cancelled = false;
    loadOnce(key, load).then(
      (data) => {
        if (!cancelled) setSettled({ key: requestKey, data });
      },
      () => {
        if (!cancelled) setSettled({ key: requestKey, data: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, load, requestKey]);

  const cached = cache.get(key) as T | undefined;
  const loading = cached === undefined && settled?.key !== requestKey;
  return {
    data: cached ?? settled?.data ?? null,
    loading,
    failed: cached === undefined && !loading && (settled?.data ?? null) === null,
    retry: () => setAttempt((n) => n + 1),
  };
}

export const useHospitals = (): Resource<HospitalDto[]> =>
  useCachedResource("hospitals", fetchHospitals);

export const useSpecialties = (): Resource<SpecialtyDto[]> =>
  useCachedResource("specialties", fetchSpecialties);
