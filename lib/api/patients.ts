import { post } from "./client";
import type { Gender, GuestVerifyDto } from "./types";

/**
 * "Verify existing patient": looks the UHID up and checks the mobile (and date of birth, when typed)
 * against the hospital record. `otpVerificationToken` is the GUEST_PATIENT token for that mobile.
 * Failures: 400 `PATIENT_VERIFICATION_FAILED` (unknown UHID or details that do not match; the message
 * deliberately does not say which), 400 `OTP_NOT_VERIFIED` (the mobile check expired).
 */
export const verifyExistingPatient = (
  input: { uhid: string; dob?: string; mobile: string; otpVerificationToken: string },
  signal?: AbortSignal,
) => post<GuestVerifyDto>("/patients/verify-existing", input, { auth: "guest", signal });

/**
 * "New patient": checks whether the typed name / date of birth / gender / mobile already match a
 * hospital record (`status: EXISTING`) or is someone new (`status: NEW`). Nothing is created here;
 * the patient is only registered (as pending) when the booking is made.
 */
export const verifyGuestPatient = (
  input: { name: string; dob: string; gender: Gender; mobile: string; otpVerificationToken: string },
  signal?: AbortSignal,
) => post<GuestVerifyDto>("/patients/guest-verify", input, { auth: "guest", signal });
