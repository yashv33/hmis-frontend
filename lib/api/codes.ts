/** The `code` values the backend puts on failed responses (see `ApiError.code`). */
export const CODE = {
  validation: "VALIDATION_FAILED",
  unauthenticated: "UNAUTHENTICATED",

  // OTP
  otpInvalid: "OTP_INVALID",
  otpExpired: "OTP_EXPIRED",
  otpAttemptsExceeded: "OTP_ATTEMPTS_EXCEEDED",
  otpResendTooSoon: "OTP_RESEND_TOO_SOON",
  /** The verification token is missing, expired (15 min) or for another number: verify again. */
  otpNotVerified: "OTP_NOT_VERIFIED",

  // sign-in
  invalidCredentials: "INVALID_CREDENTIALS",
  accountLocked: "ACCOUNT_LOCKED",
  accountNotFound: "ACCOUNT_NOT_FOUND",
  refreshTokenInvalid: "REFRESH_TOKEN_INVALID",

  // doctors and slots
  doctorNotFound: "DOCTOR_NOT_FOUND",
  hospitalRequired: "HOSPITAL_REQUIRED",
  onlineBookingNotAvailable: "ONLINE_BOOKING_NOT_AVAILABLE",
  slotUnavailable: "SLOT_UNAVAILABLE",

  // patients and booking
  patientVerificationFailed: "PATIENT_VERIFICATION_FAILED",
  consentRequired: "CONSENT_REQUIRED",
  followUpNotEligible: "FOLLOW_UP_NOT_ELIGIBLE",
  referralNotEligible: "REFERRAL_NOT_ELIGIBLE",
  idempotencyKeyReused: "IDEMPOTENCY_KEY_REUSED",

  // manage
  appointmentNotFound: "APPOINTMENT_NOT_FOUND",
  appointmentAccessDenied: "APPOINTMENT_ACCESS_DENIED",
  rescheduleNotAllowed: "RESCHEDULE_NOT_ALLOWED",
  outsideEligibilityPeriod: "OUTSIDE_ELIGIBILITY_PERIOD",
  sameSlot: "SAME_SLOT",
  cancellationNotAllowed: "CANCELLATION_NOT_ALLOWED",
} as const;
