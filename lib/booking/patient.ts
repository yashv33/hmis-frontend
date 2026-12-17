import type { Gender } from "@/lib/api/types";
import { now } from "./dates";

/** Length of the one-time code the backend sends. */
export const OTP_LENGTH = 6;

export const GENDERS = ["Female", "Male", "Other"] as const;

/** Digits only, at most 10, without a leading 91 / 0 country or trunk prefix. */
export function mobileDigits(raw: string) {
  let digits = raw.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  return digits.slice(0, 10);
}

/** "9876543210" → "+91 98765 43210" (partial input is formatted as far as it goes). */
export function formatMobile(digits: string) {
  if (!digits) return "";
  const head = digits.slice(0, 5);
  const tail = digits.slice(5);
  return `+91 ${head}${tail ? ` ${tail}` : ""}`;
}

export const isValidMobile = (digits: string) => /^[6-9]\d{9}$/.test(digits);

/** Masks typed digits as DD/MM/YYYY. */
export function formatDobInput(raw: string) {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean);
  return parts.join("/");
}

/** A real calendar date in the past, as a Date (or null). */
export function parseDob(value: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  if (y < 1900 || date > now()) return null;
  return date;
}

export function ageInYears(dob: Date) {
  const today = now();
  let age = today.getFullYear() - dob.getFullYear();
  const birthdayPassed =
    today.getMonth() > dob.getMonth() ||
    (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate());
  if (!birthdayPassed) age -= 1;
  return Math.max(0, age);
}

export const ageLabel = (age: number) => `${age} ${age === 1 ? "Year" : "Years"}`;

export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

/** "14/08/1984" → "1984-08-14" (the format the backend takes); `null` when it is not a real date. */
export function dobToIso(typed: string) {
  const date = parseDob(typed);
  if (!date) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** The gender list's label → the backend's enum. */
export const genderToApi = (label: string): Gender | undefined =>
  ({ Female: "FEMALE", Male: "MALE", Other: "OTHER" } as Record<string, Gender>)[label];
