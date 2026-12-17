"use client";

import { useSyncExternalStore } from "react";
import type { AccountUserDto, AuthDto, GuestDto } from "./types";

/**
 * The tokens the backend hands out, kept in the browser.
 *
 *  account  a signed-in patient (ACCESS token for role USER + the refresh token). "Remember me"
 *           keeps it in localStorage (30 days); otherwise it lives in sessionStorage (this tab).
 *  guest    the anonymous booking token from POST /auth/guest (2 h), sessionStorage.
 *  lookup   the token POST /appointments/guest/lookup returns for ONE appointment, sessionStorage.
 *
 * Security note: tokens in web storage are readable by any script running on the page (XSS). The
 * alternative is a same-origin proxy that keeps them in httpOnly cookies; that is not built yet.
 * The access token is short-lived (30 min) and is never put in a URL.
 */

type StoredToken = { accessToken: string; expiresAt: number };

export type AccountSession = StoredToken & {
  refreshToken: string;
  refreshExpiresAt: number;
  user: AccountUserDto;
  /** True when "Remember me" put it in localStorage. */
  persistent: boolean;
};

export type GuestSession = StoredToken & { guestId: string };
export type LookupSession = StoredToken & { appointmentRef: string };

const ACCOUNT_KEY = "tiameds.account";
const GUEST_KEY = "tiameds.guest";
const LOOKUP_KEY = "tiameds.lookup";
const GUEST_BOOKINGS_KEY = "tiameds.guest-bookings";

/** Treat a token as expired a little early so a request never leaves with one about to lapse. */
const SKEW_MS = 30_000;

const storageOf = (kind: "session" | "local"): Storage | null => {
  try {
    return kind === "local" ? localStorage : sessionStorage;
  } catch {
    return null;
  }
};

const readRaw = (storage: Storage | null, key: string): string | null => {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
};

/** `false` when storage is unavailable (private mode): the caller then keeps the value in memory. */
const writeRaw = (storage: Storage | null, key: string, value: string | null): boolean => {
  try {
    if (!storage) return false;
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

const parse = <T>(raw: string | null): T | null => {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

/**
 * A small observable cell over web storage. `persistent` cells look in localStorage first, then
 * sessionStorage; the snapshot is cached by raw string so `useSyncExternalStore` stays stable.
 * When storage is unavailable the value is held in memory.
 */
function createCell<T>(key: string, opts: { persistent?: boolean } = {}) {
  const listeners = new Set<() => void>();
  let memory: T | null = null;
  let cachedRaw: string | null | undefined;
  let cachedValue: T | null = null;

  const rawNow = () =>
    (opts.persistent ? readRaw(storageOf("local"), key) : null) ?? readRaw(storageOf("session"), key);

  const read = (): T | null => {
    if (typeof window === "undefined") return null;
    const raw = rawNow();
    if (raw === null) return memory;
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedValue = parse<T>(raw);
    }
    return cachedValue;
  };

  const emit = () => listeners.forEach((l) => l());

  const write = (value: T, where: "session" | "local" = "session") => {
    const stored = writeRaw(storageOf(where), key, JSON.stringify(value));
    memory = stored ? null : value;
    // a value lives in exactly one storage
    if (opts.persistent) writeRaw(storageOf(where === "local" ? "session" : "local"), key, null);
    cachedRaw = undefined;
    emit();
  };

  const clear = () => {
    memory = null;
    writeRaw(storageOf("session"), key, null);
    if (opts.persistent) writeRaw(storageOf("local"), key, null);
    cachedRaw = undefined;
    cachedValue = null;
    emit();
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    // another tab signing in or out
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) {
        cachedRaw = undefined;
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  };

  return { read, write, clear, subscribe, use: () => useSyncExternalStore(subscribe, read, () => null) };
}

const account = createCell<AccountSession>(ACCOUNT_KEY, { persistent: true });
const guest = createCell<GuestSession>(GUEST_KEY);
const lookup = createCell<LookupSession>(LOOKUP_KEY);
/** References of appointments this tab booked as the anonymous guest (only that guest can open them). */
const guestBookings = createCell<string[]>(GUEST_BOOKINGS_KEY);

const fresh = (token: StoredToken | null): token is StoredToken =>
  token !== null && token.expiresAt - SKEW_MS > Date.now();

/* ------------------------------------------------------------------------------------------ */
/* Account                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export const getAccountSession = account.read;

export function saveAccountSession(auth: AuthDto, rememberMe: boolean) {
  const now = Date.now();
  account.write(
    {
      accessToken: auth.accessToken,
      expiresAt: now + auth.expiresIn * 1000,
      refreshToken: auth.refreshToken,
      refreshExpiresAt: now + auth.refreshExpiresIn * 1000,
      user: auth.user,
      persistent: rememberMe,
    },
    rememberMe ? "local" : "session",
  );
}

/** A refresh answered with new tokens: replace them but keep where the session is stored. */
export function replaceAccountSession(auth: AuthDto) {
  const current = account.read();
  saveAccountSession(auth, current?.persistent ?? false);
}

export function clearAccountSession() {
  account.clear();
}

/** The signed-in account while its refresh token is still valid (the access token may need a refresh). */
export function currentAccount(): AccountSession | null {
  const session = account.read();
  return session && session.refreshExpiresAt > Date.now() ? session : null;
}

export const isAccessFresh = (session: AccountSession) => fresh(session);

export function useAccountSession(): AccountSession | null {
  const session = account.use();
  return session && session.refreshExpiresAt > Date.now() ? session : null;
}

/* ------------------------------------------------------------------------------------------ */
/* Guest (booking) and lookup (one appointment) tokens                                         */
/* ------------------------------------------------------------------------------------------ */

export function freshGuestSession(): GuestSession | null {
  const session = guest.read();
  return fresh(session) ? session : null;
}

export function saveGuestSession(dto: GuestDto) {
  guest.write({
    accessToken: dto.accessToken,
    expiresAt: Date.now() + dto.expiresIn * 1000,
    guestId: dto.guestId,
  });
}

export const clearGuestSession = guest.clear;

export function freshLookupSession(appointmentRef?: string): LookupSession | null {
  const session = lookup.read();
  if (!fresh(session)) return null;
  return appointmentRef && session.appointmentRef !== appointmentRef ? null : session;
}

export function saveLookupSession(token: { accessToken: string; expiresIn: number }, appointmentRef: string) {
  lookup.write({
    accessToken: token.accessToken,
    expiresAt: Date.now() + token.expiresIn * 1000,
    appointmentRef,
  });
}

export const clearLookupSession = lookup.clear;

/** Remembers that the booking wizard (the anonymous guest) made this appointment. */
export function rememberGuestBooking(appointmentRef: string) {
  const known = guestBookings.read() ?? [];
  if (!known.includes(appointmentRef)) guestBookings.write([...known, appointmentRef]);
}

const bookedAsGuest = (appointmentRef: string) => (guestBookings.read() ?? []).includes(appointmentRef);

/** Everything: sign out, or the backend rejected the refresh token. */
export function clearAllSessions() {
  account.clear();
  guest.clear();
  lookup.clear();
  guestBookings.clear();
}

/**
 * Which credential to use for `/appointments/{ref}…`: the token from "Find Your Appointment" for
 * that reference, else the booking guest for what this tab booked (a signed-in account cannot open
 * an appointment the guest made), else the signed-in account, else the guest.
 */
export function authForAppointment(appointmentRef: string): "lookup" | "account" | "guest" {
  if (freshLookupSession(appointmentRef)) return "lookup";
  if (bookedAsGuest(appointmentRef) && freshGuestSession()) return "guest";
  if (currentAccount()) return "account";
  return "guest";
}
