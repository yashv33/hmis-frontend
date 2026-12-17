import { ensureGuestToken, post } from "./client";
import { clearAllSessions, currentAccount, saveAccountSession } from "./session";
import type { AuthDto, OtpSendDto } from "./types";

export type LoginInput = { identifier: string; password: string; rememberMe?: boolean };

/** Signs a patient in and keeps the session. Wrong credentials are 401 `INVALID_CREDENTIALS`. */
export async function login(input: LoginInput, signal?: AbortSignal) {
  const dto = await post<AuthDto>(
    "/auth/login",
    { identifier: input.identifier, password: input.password, rememberMe: !!input.rememberMe },
    { signal },
  );
  saveAccountSession(dto, !!input.rememberMe);
  return dto;
}

/** Revokes the refresh token (best effort) and forgets every token held in this browser. */
export async function logout() {
  const session = currentAccount();
  clearAllSessions();
  if (!session) return;
  try {
    await post<void>("/auth/logout", { refreshToken: session.refreshToken });
  } catch {
    // already signed out locally; a failed revoke only leaves an unused refresh token behind
  }
}

/** Forgot password step 1: sends the reset OTP to the registered mobile (or e-mail). */
export const forgotPassword = (identifier: string, signal?: AbortSignal) =>
  post<OtpSendDto>("/auth/forgot-password", { identifier }, { signal });

/** Forgot password step 3: `verificationToken` comes from verifying the PASSWORD_RESET OTP. */
export const resetPassword = (
  input: { identifier: string; verificationToken: string; newPassword: string },
  signal?: AbortSignal,
) => post<void>("/auth/reset-password", input, { signal });

/** Makes sure an anonymous booking token exists (called on demand by guest endpoints). */
export const startGuestSession = ensureGuestToken;
