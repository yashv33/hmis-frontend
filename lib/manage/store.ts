"use client";

import { CODE } from "@/lib/api/codes";
import { hasCode } from "@/lib/api/errors";
import { sendOtp } from "@/lib/api/otp";
import { clearLookupSession } from "@/lib/api/session";
import { createSessionStore } from "@/lib/session/create-store";
import { forgetAppointments } from "./appointment";

/** Why the visitor is back on "Find Your Appointment": shown once, above the form. */
export type ManageNotice = "not-found" | "expired";

/**
 * The appointment being managed (G-02 Reschedule / G-03 Cancel), kept in sessionStorage so back,
 * forward and a refresh keep their place. The appointment itself is never stored here: it is read
 * from the backend, with the credential `authForAppointment` picks (the token "Find Your
 * Appointment" returned, the signed-in account, or the guest that booked it).
 */
export type ManageSession = {
  /** "APT000123", as typed on "Find Your Appointment". */
  reference: string;
  /** The booking-contact mobile, 10 digits. */
  mobile: string;
  /** The code sent to that mobile (`POST /otp/send`, purpose APPOINTMENT_LOOKUP). */
  otpId: string;
  /** "+91 98XXX XX210". */
  maskedTarget: string;
  /** When (epoch ms) a new code may be asked for, and when the code stops working. */
  resendAt: number;
  expiresAt: number;
  /** The appointment may be read: the code was verified, or it was opened by `openAppointment`. */
  verified: boolean;
  /**
   * Counts the times the backend's copy of the appointment changed (or a session started over):
   * it is part of every request key, so a page restored by back / forward never shows stale data.
   */
  epoch: number;
  notice: ManageNotice | null;
};

const EMPTY: ManageSession = {
  reference: "",
  mobile: "",
  otpId: "",
  maskedTarget: "",
  resendAt: 0,
  expiresAt: 0,
  verified: false,
  epoch: 0,
  notice: null,
};

export const manageStore = createSessionStore<ManageSession>("tiameds.manage", EMPTY);

/** Appointment references are "APT" and six digits (as on the confirmation screen). */
export const REFERENCE_PATTERN = /^APT\d{6}$/;

export const normalizeReference = (raw: string) => raw.trim().toUpperCase().replace(/\s+/g, "");

/**
 * "Find Appointment": sends the one-time code to the booking-contact mobile and starts the manage
 * session on the Verify step. A code asked for a moment ago (429 `OTP_RESEND_TOO_SOON`) is still good,
 * so with `reuse` the session carries on with it instead of failing. Whether the reference and the
 * mobile belong together is only answered after the code is verified (`lookupAppointment`).
 */
export async function requestLookupCode(
  reference: string,
  mobile: string,
  { reuse = true }: { reuse?: boolean } = {},
): Promise<void> {
  const current = manageStore.read();
  try {
    const sent = await sendOtp("APPOINTMENT_LOOKUP", mobile);
    const at = Date.now();
    forgetAppointments();
    manageStore.write({
      reference,
      mobile,
      otpId: sent.otpId,
      maskedTarget: sent.maskedTarget,
      resendAt: at + sent.resendAfterSeconds * 1000,
      expiresAt: at + sent.expiresInSeconds * 1000,
      verified: false,
      epoch: current.epoch + 1,
      notice: null,
    });
  } catch (error) {
    const stillGood = current.mobile === mobile && current.otpId !== "" && current.expiresAt > Date.now();
    if (reuse && hasCode(error, CODE.otpResendTooSoon) && stillGood) {
      manageStore.write({ ...current, reference, verified: false, epoch: current.epoch + 1, notice: null });
      return;
    }
    throw error;
  }
}

/**
 * Opens an appointment the visitor already has access to — one just booked in this browser (the
 * booking guest's token) or one of the signed-in account — without asking for a code: the details
 * page loads it straight away. The caller navigates to "/manage-appointment/details" itself.
 */
export function openAppointment(reference: string): void {
  const current = manageStore.read();
  forgetAppointments();
  manageStore.write({ ...EMPTY, reference, verified: true, epoch: current.epoch + 1 });
}

/** The backend's copy of the appointment changed: whatever is on screen is read again. */
export function refreshManage() {
  manageStore.update({ epoch: manageStore.read().epoch + 1 });
}

/** The reference and the mobile matched no booking: back to "Find Your Appointment", Not Found state. */
export function appointmentNotFound() {
  forgetAppointments();
  clearLookupSession();
  manageStore.update({ notice: "not-found", verified: false });
}

/**
 * The credential for the appointment lapsed or was never valid (401 / 403 / unknown reference): the
 * visitor finds it again. The reference and number are kept so the form is filled in.
 */
export function expireManageSession() {
  const current = manageStore.read();
  forgetAppointments();
  clearLookupSession();
  manageStore.write({
    ...EMPTY,
    reference: current.reference,
    mobile: current.mobile,
    epoch: current.epoch + 1,
    notice: "expired",
  });
}
