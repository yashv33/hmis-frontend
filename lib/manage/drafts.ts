"use client";

import { createSessionStore } from "@/lib/session/create-store";

/** The slot chosen on "Reschedule Appointment", kept while the review step runs. */
export type RescheduleDraft = { reference: string; date: string | null; time: string | null };
export const rescheduleStore = createSessionStore<RescheduleDraft>("tiameds.reschedule", {
  reference: "",
  date: null,
  time: null,
});

/**
 * The reason picked on "Cancel Appointment": the backend's `code` ("BOOKING_MISTAKE"), the `label`
 * it is listed under, and the free text of "Other" (`OTHER`).
 */
export type CancelDraft = { reference: string; reason: string; label: string; other: string };
export const cancelStore = createSessionStore<CancelDraft>("tiameds.cancel-draft", {
  reference: "",
  reason: "",
  label: "",
  other: "",
});

/** The code the backend takes for "Other", which needs the free text. */
export const OTHER_REASON = "OTHER";

/** What the reason reads as on the review screen ("Other" shows the free text). */
export const reasonLabel = (draft: CancelDraft) =>
  draft.reason === OTHER_REASON && draft.other.trim() ? draft.other.trim() : draft.label;
