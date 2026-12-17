import { post } from "./client";
import type { OtpPurpose, OtpSendDto, OtpVerifyDto } from "./types";

/**
 * Sends a one-time code to a 10-digit mobile (or an e-mail for PROFILE_EMAIL). The backend throttles
 * resends (`resendAfterSeconds`, 429 `OTP_RESEND_TOO_SOON`) and, in development, always uses 123456.
 */
export const sendOtp = (purpose: OtpPurpose, target: string, signal?: AbortSignal) =>
  post<OtpSendDto>("/otp/send", { purpose, target }, { signal });

/**
 * Checks the code. A wrong code is 400 `OTP_INVALID`, an old one 400 `OTP_EXPIRED`, and after 5 wrong
 * tries 400 `OTP_ATTEMPTS_EXCEEDED` (send a new code).
 * The returned `verificationToken` proves the check to the next call and lapses after 15 minutes.
 */
export const verifyOtp = (otpId: string, code: string, signal?: AbortSignal) =>
  post<OtpVerifyDto>("/otp/verify", { otpId, code }, { signal });
