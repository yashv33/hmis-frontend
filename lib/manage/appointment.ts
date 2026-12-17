import { fetchAppointment, fetchCancelOptions, fetchRescheduleOptions } from "@/lib/api/appointments";
import type { AppointmentView, CancellationInfoDto } from "@/lib/api/types";

/**
 * Reading the appointment being managed. The backend is the only source of truth; the last view it
 * sent is kept in memory (never in storage) so the next screen can draw at once — straight after
 * "Find Your Appointment", or after a reschedule or cancellation — while a fresh one loads.
 */
const known = new Map<string, AppointmentView>();

export const rememberAppointment = (view: AppointmentView) => {
  known.set(view.appointmentRef, view);
};

export const knownAppointment = (reference: string): AppointmentView | null => known.get(reference) ?? null;

export const forgetAppointments = () => known.clear();

export async function loadAppointment(reference: string, signal: AbortSignal) {
  const view = await fetchAppointment(reference, undefined, signal);
  rememberAppointment(view);
  return view;
}

/** The reschedule screen's data: allowed or why not, the next week's days, and the appointment. */
export async function loadRescheduleOptions(reference: string, signal: AbortSignal) {
  const options = await fetchRescheduleOptions(reference, undefined, signal);
  rememberAppointment(options.appointment);
  return options;
}

/** The cancel screen's data: allowed or why not, the reasons to pick from, and the appointment. */
export async function loadCancelOptions(reference: string, signal: AbortSignal) {
  const options = await fetchCancelOptions(reference, signal);
  rememberAppointment(options.appointment);
  return options;
}

/** `cancelledAt` is a date-time ("2026-12-03T10:15:30"): the day it happened, as an ISO date. */
export const cancelledOn = (info: CancellationInfoDto) => info.cancelledAt.slice(0, 10);

/**
 * What the cancellation reason reads as: the text the patient wrote for "Other", otherwise the
 * backend's reason code as a sentence ("BOOKING_MISTAKE" → "Booking mistake", the label
 * `GET …/cancel/options` lists it under).
 */
export function cancellationReasonText(info: CancellationInfoDto) {
  const other = info.otherReason?.trim();
  if (info.reason === "OTHER" && other) return other;
  const words = info.reason.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
