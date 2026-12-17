import { CODE } from "@/lib/api/codes";
import { isApiError } from "@/lib/api/errors";

export const OTP_LENGTH = 6;

export const PASSWORD_RULES_MESSAGE =
  "Use at least 8 characters, with a letter, a number and a symbol.";

// The three character classes of the backend rule (AuthService.assertPasswordRules), which looks at
// UTF-16 code units through java.lang.Character. Matching one code unit at a time with the same
// Unicode categories gives the same answer for every password, accented letters and emoji included.
const LETTER = /^\p{L}$/u; // Character.isLetter
const DIGIT = /^\p{Nd}$/u; // Character.isDigit
const WHITESPACE = /^[\p{Z}\t\n\v\f\r\u001C-\u001F]$/u; // Character.isWhitespace …
const NO_BREAK_SPACE = /^[\u00A0\u2007\u202F]$/; // … which leaves out the no-break spaces

/**
 * Design copy: "At least 8 characters, with a letter, a number and a symbol." A symbol is anything
 * that is not a letter, a digit or whitespace, exactly as the backend counts it.
 */
export function passwordMeetsRules(password: string): boolean {
  if (password.length < 8) return false;
  let letter = false;
  let digit = false;
  let symbol = false;
  for (let i = 0; i < password.length; i += 1) {
    const unit = password[i];
    if (LETTER.test(unit)) letter = true;
    else if (DIGIT.test(unit)) digit = true;
    else if (NO_BREAK_SPACE.test(unit) || !WHITESPACE.test(unit)) symbol = true;
  }
  return letter && digit && symbol;
}

export function validateOtp(code: string): string | undefined {
  return code.length === OTP_LENGTH ? undefined : `Enter the ${OTP_LENGTH}-digit code`;
}

export function validateNewPassword(password: string): string | undefined {
  if (!password) return "Enter a new password";
  return passwordMeetsRules(password) ? undefined : PASSWORD_RULES_MESSAGE;
}

export function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (!confirm) return "Confirm your new password";
  return confirm === password ? undefined : "Passwords don't match.";
}

/**
 * The backend's own words when it rejects the new password after all (400 VALIDATION_FAILED). It
 * leads with the field name — "newPassword: use at least 8 characters, …" — which is dropped so the
 * sentence reads like the form's own. `undefined` for any other failure.
 */
export function passwordRuleMessage(error: unknown): string | undefined {
  if (!isApiError(error) || error.code !== CODE.validation) return undefined;
  const prefix = "newPassword:";
  const message =
    error.fieldMessage("newPassword") ??
    (error.message.startsWith(prefix) ? error.message.slice(prefix.length) : undefined);
  const text = message?.trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : undefined;
}
