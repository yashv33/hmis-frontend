"use client";

import { fetchAvailability, fetchSlots } from "@/lib/api/doctors";
import type { ConsultationMode } from "@/lib/api/types";
import { useRequest } from "@/lib/api/use-request";
import { BOOKING_WINDOW_DAYS, groupsFromSlots, type SlotGroup } from "./availability";

type Target = { doctorId: string | null; hospitalId: string | null; mode: ConsultationMode };

/**
 * Free-slot counts for the whole booking window, as `{ "2026-12-05": 7, … }`: one call feeds both
 * the seven-day strip and the calendar. `counts` is `null` until loaded (or when it failed).
 */
export function useAvailabilityCounts({ doctorId, hospitalId, mode }: Target) {
  const key = doctorId && hospitalId ? `availability|${doctorId}|${hospitalId}|${mode}` : null;
  const request = useRequest(key, async (signal) => {
    const dto = await fetchAvailability(doctorId!, { hospitalId: hospitalId!, mode, days: BOOKING_WINDOW_DAYS }, signal);
    const counts: Record<string, number> = {};
    for (const day of dto.days) counts[day.date] = day.slotCount;
    return counts;
  });
  return { counts: request.data, loading: request.loading, failed: request.failed, retry: request.retry };
}

/** One day's slots, grouped Morning / Afternoon / Evening. Empty while loading or when it failed. */
export function useDaySlots({ doctorId, hospitalId, mode }: Target, date: string | null) {
  const key = doctorId && hospitalId && date ? `slots|${doctorId}|${hospitalId}|${mode}|${date}` : null;
  const request = useRequest(key, async (signal) => {
    const dto = await fetchSlots(doctorId!, { hospitalId: hospitalId!, mode, date: date! }, signal);
    return groupsFromSlots(dto);
  });
  const groups: SlotGroup[] = request.data ?? [];
  return { groups, loaded: request.data !== null, loading: request.loading, failed: request.failed, retry: request.retry };
}
