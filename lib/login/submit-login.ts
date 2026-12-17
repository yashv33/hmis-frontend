import { login } from "@/lib/api/auth";
import { CODE } from "@/lib/api/codes";
import { errorMessage, hasCode } from "@/lib/api/errors";
import type { LoginSubmitHandler } from "./types";
import { normalizeMobile } from "./validation";

/** The "Incorrect Details" banner. The backend's 401 INVALID_CREDENTIALS carries the same sentence. */
const INCORRECT_DETAILS = "Incorrect login details. Please try again";

/**
 * What `POST /auth/login` takes as `identifier`: the 10-digit mobile number (the backend would also
 * strip "+91 98765 43210" itself) or the e-mail address (the backend lower-cases it).
 */
export function loginIdentifier(raw: string): string {
  const value = raw.trim();
  return value.includes("@") ? value : normalizeMobile(value);
}

/**
 * Signs in with the backend (`login()` keeps the session) and maps what can go wrong onto the
 * form's banner:
 *  - 401 INVALID_CREDENTIALS  wrong mobile / e-mail or password. An unknown account answers the
 *                             same, so the screen can't be used to find out who is registered.
 *                             Banner, and both fields turn red.
 *  - 423 ACCOUNT_LOCKED       five wrong passwords lock the account for 15 minutes; the backend's
 *                             own sentence ("Too many failed attempts. Try again in a few minutes.")
 *  - anything else            the backend's sentence, or "We couldn't reach TiaMeds…" when offline
 */
export const submitLogin: LoginSubmitHandler = async (values) => {
  try {
    await login({
      identifier: loginIdentifier(values.identifier),
      password: values.password,
      rememberMe: values.remember,
    });
    return { ok: true };
  } catch (error) {
    if (hasCode(error, CODE.invalidCredentials)) {
      return { ok: false, message: INCORRECT_DETAILS, credentialsRejected: true };
    }
    return { ok: false, message: errorMessage(error) };
  }
};
