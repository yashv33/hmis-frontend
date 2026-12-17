import { get, post, type AuthKind } from "./client";
import { authForAppointment, rememberGuestBooking, saveLookupSession } from "./session";
import type {
  AppointmentListDto,
  AppointmentView,
  BookingConfirmationDto,
  BookingPayload,
  CancelDto,
  CancelOptionsDto,
  EligibilityDto,
  FollowUpEligibilityPayload,
  LookupDto,
  LookupPayload,
  QuoteDto,
  ReferralEligibilityPayload,
  RescheduleDto,
  RescheduleOptionsDto,
  ReschedulePreviewDto,
} from "./types";

const ref = (appointmentRef: string) => encodeURIComponent(appointmentRef);

/* ------------------------------------------------------------------------------------------ */
/* Booking (the wizard always acts as the anonymous guest)                                     */
/* ------------------------------------------------------------------------------------------ */

/** Follow-up check: was `previousAppointmentRef` a completed visit with this doctor in the last 14 days? */
export const checkFollowUp = (payload: FollowUpEligibilityPayload, signal?: AbortSignal) =>
  post<EligibilityDto>("/appointments/eligibility/follow-up", payload, { auth: "guest", signal });

/** Referral check: is `referralRef` valid for this doctor and unused? */
export const checkReferral = (payload: ReferralEligibilityPayload, signal?: AbortSignal) =>
  post<EligibilityDto>("/appointments/eligibility/referral", payload, { auth: "guest", signal });

/** The review screen: everything about the booking, without holding the slot. */
export const quoteAppointment = (payload: BookingPayload, signal?: AbortSignal) =>
  post<QuoteDto>("/appointments/quote", payload, { auth: "guest", signal });

/**
 * Books the slot. `idempotencyKey` makes a double-click or a retry after a lost response return the
 * same booking instead of a second one; keep it for as long as the draft is the same.
 * Failures worth handling (see `CODE`): `SLOT_UNAVAILABLE` (someone took it first),
 * `OTP_NOT_VERIFIED` (the mobile verification expired), `FOLLOW_UP_NOT_ELIGIBLE` /
 * `REFERRAL_NOT_ELIGIBLE`, `CONSENT_REQUIRED`, `ONLINE_BOOKING_NOT_AVAILABLE`.
 */
export async function bookAppointment(payload: BookingPayload, idempotencyKey: string, signal?: AbortSignal) {
  const confirmation = await post<BookingConfirmationDto>("/appointments", payload, {
    auth: "guest",
    headers: { "Idempotency-Key": idempotencyKey },
    signal,
  });
  // Only the guest that booked it can open it again without "Find Your Appointment".
  rememberGuestBooking(confirmation.appointment.appointmentRef);
  return confirmation;
}

/** A fresh idempotency key for one booking attempt. */
export const newIdempotencyKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/* ------------------------------------------------------------------------------------------ */
/* Finding and reading appointments                                                            */
/* ------------------------------------------------------------------------------------------ */

/**
 * "Find Your Appointment": reference + booking mobile + a verified APPOINTMENT_LOOKUP OTP token.
 * The token it returns is kept (it only opens this appointment) and used by the manage calls.
 */
export async function lookupAppointment(payload: LookupPayload, signal?: AbortSignal) {
  const dto = await post<LookupDto>("/appointments/guest/lookup", payload, { signal });
  saveLookupSession(dto, dto.appointment.appointmentRef);
  return dto;
}

export const fetchAppointment = (appointmentRef: string, auth?: AuthKind, signal?: AbortSignal) =>
  get<AppointmentView>(`/appointments/${ref(appointmentRef)}`, {
    auth: auth ?? authForAppointment(appointmentRef),
    signal,
  });

export type AppointmentListParams = {
  tab?: "upcoming" | "past" | "cancelled" | string;
  patientId?: string;
  hospitalId?: string;
  page?: number;
  size?: number;
};

/** The signed-in patient's appointments (My Appointments). */
export const fetchMyAppointments = (params: AppointmentListParams = {}, signal?: AbortSignal) =>
  get<AppointmentListDto>("/appointments", { auth: "account", query: { ...params }, signal });

/* ------------------------------------------------------------------------------------------ */
/* Reschedule                                                                                  */
/* ------------------------------------------------------------------------------------------ */

export const fetchRescheduleOptions = (appointmentRef: string, date?: string, signal?: AbortSignal) =>
  get<RescheduleOptionsDto>(`/appointments/${ref(appointmentRef)}/reschedule/options`, {
    auth: authForAppointment(appointmentRef),
    query: { date },
    signal,
  });

export const previewReschedule = (
  appointmentRef: string,
  slot: { date: string; time: string },
  signal?: AbortSignal,
) =>
  post<ReschedulePreviewDto>(`/appointments/${ref(appointmentRef)}/reschedule/preview`, slot, {
    auth: authForAppointment(appointmentRef),
    signal,
  });

export const rescheduleAppointment = (
  appointmentRef: string,
  slot: { date: string; time: string },
  signal?: AbortSignal,
) =>
  post<RescheduleDto>(`/appointments/${ref(appointmentRef)}/reschedule`, slot, {
    auth: authForAppointment(appointmentRef),
    signal,
  });

/* ------------------------------------------------------------------------------------------ */
/* Cancel                                                                                      */
/* ------------------------------------------------------------------------------------------ */

export const fetchCancelOptions = (appointmentRef: string, signal?: AbortSignal) =>
  get<CancelOptionsDto>(`/appointments/${ref(appointmentRef)}/cancel/options`, {
    auth: authForAppointment(appointmentRef),
    signal,
  });

/** `reason` is a `code` from `fetchCancelOptions().reasons`; `otherReason` is required for "OTHER" (max 200). */
export const cancelAppointment = (
  appointmentRef: string,
  input: { reason: string; otherReason?: string },
  signal?: AbortSignal,
) =>
  post<CancelDto>(`/appointments/${ref(appointmentRef)}/cancel`, input, {
    auth: authForAppointment(appointmentRef),
    signal,
  });
