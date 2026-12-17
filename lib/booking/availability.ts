import type { AvailabilityDayDto, SlotsDto } from "@/lib/api/types";
import { MONTHS_SHORT, WEEKDAYS_SHORT, addDays, now, parseISODate, toISODate } from "./dates";

/**
 * Slots and availability come from the backend (`GET /doctors/{slug}/availability` and `/slots`,
 * see `lib/api/doctors.ts` and `use-availability.ts`). This file holds the shapes the date strip,
 * calendar and time-slot picker draw, and the mapping from the API's.
 */

/** Bookings open this many days ahead (today included); later dates show as unavailable. */
export const BOOKING_WINDOW_DAYS = 60;

export type TimeSlot = { time: string; available: boolean };
export type SlotGroup = { id: "morning" | "afternoon" | "evening"; label: string; slots: TimeSlot[] };

export type DateChipData = {
  date: string;
  /** "Today" or the short weekday ("Wed"). */
  day: string;
  dayOfMonth: string;
  month: string;
  /** How many free slots the day has; 0 draws the chip as unavailable. */
  available: number;
};

/** Last day the booking window reaches (`days` from the availability call, today counting as day one). */
export const lastBookableDate = () => toISODate(addDays(now(), BOOKING_WINDOW_DAYS - 1));

/** One day of the API's availability strip → a date chip. */
export const chipFromDay = (day: AvailabilityDayDto): DateChipData => ({
  date: day.date,
  day: day.day,
  dayOfMonth: day.dayOfMonth,
  month: day.month,
  available: day.slotCount,
});

/** The API's slot groups → the groups the picker draws (empty while there is no answer yet). */
export const groupsFromSlots = (slots: SlotsDto | null): SlotGroup[] =>
  (slots?.groups ?? []).map((group) => ({
    id: group.period.toLowerCase() as SlotGroup["id"],
    label: group.label,
    slots: group.slots.map((slot) => ({ time: slot.time, available: slot.available })),
  }));

/** Is `time` a free slot in these groups? */
export const hasFreeSlot = (groups: SlotGroup[], time: string | null) =>
  !!time && groups.some((group) => group.slots.some((slot) => slot.time === time && slot.available));

/**
 * The strip of `days` chips starting at `startISO`, with each day's slot count from `counts`
 * (date → free slots, as loaded for the whole booking window). Days outside the window count as 0.
 */
export function dateStrip(counts: Record<string, number>, startISO: string, days = 7): DateChipData[] {
  const today = toISODate(now());
  const start = parseISODate(startISO);
  return Array.from({ length: days }, (_, offset) => {
    const d = addDays(start, offset);
    const iso = toISODate(d);
    return {
      date: iso,
      day: iso === today ? "Today" : WEEKDAYS_SHORT[d.getDay()],
      dayOfMonth: String(d.getDate()).padStart(2, "0"),
      month: MONTHS_SHORT[d.getMonth()],
      available: counts[iso] ?? 0,
    };
  });
}

/** "7 slots" · "1 slot" · "No slots" */
export const slotCountLabel = (count: number) =>
  count === 0 ? "No slots" : `${count} ${count === 1 ? "slot" : "slots"}`;
