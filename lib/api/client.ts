"use client";

import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "./config";
import { ApiError, isApiError, type FieldError } from "./errors";
import {
  clearAccountSession,
  clearGuestSession,
  currentAccount,
  freshGuestSession,
  freshLookupSession,
  isAccessFresh,
  replaceAccountSession,
  saveGuestSession,
} from "./session";
import type { ApiEnvelope, AuthDto, GuestDto } from "./types";

/**
 * Which credential a call carries:
 *  none     public endpoints (doctors, slots, OTP, login …)
 *  account  the signed-in patient (refreshed on expiry); 401 "sign in" when there is none
 *  guest    the anonymous booking token, requested on first use and re-requested when it lapses
 *  lookup   the token from "Find Your Appointment"; it cannot be renewed, the person verifies again
 */
export type AuthKind = "none" | "account" | "guest" | "lookup";

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  auth?: AuthKind;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

const UNAUTHENTICATED = (message: string, code = "UNAUTHENTICATED") =>
  new ApiError({ status: 401, message, code });

function buildUrl(path: string, query?: RequestOptions["query"]) {
  if (!API_BASE_URL) {
    throw new ApiError({
      status: 0,
      code: "API_NOT_CONFIGURED",
      message: "The TiaMeds API address is not set (NEXT_PUBLIC_API_BASE_URL).",
    });
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`;
}

function toFieldErrors(data: unknown): FieldError[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (item): item is FieldError =>
      !!item && typeof item === "object" && typeof (item as FieldError).field === "string" && typeof (item as FieldError).message === "string",
  );
}

/** One HTTP round trip: unwraps the `{success, message, code, data}` envelope or throws `ApiError`. */
async function send<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
  const url = buildUrl(path, options.query);
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onAbort);

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    // a caller that navigated away cancels on purpose: let it see the AbortError
    if (options.signal?.aborted && !timedOut) throw error;
    throw new ApiError({
      status: 0,
      code: timedOut ? "TIMEOUT" : "NETWORK",
      message: "We couldn't reach TiaMeds. Check your connection and try again.",
    });
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }

  const text = await response.text();
  let envelope: ApiEnvelope<T> | null = null;
  try {
    envelope = text ? (JSON.parse(text) as ApiEnvelope<T>) : null;
  } catch {
    envelope = null;
  }

  if (!response.ok || (envelope && envelope.success === false)) {
    throw new ApiError({
      status: response.status,
      code: envelope?.code ?? null,
      message: envelope?.message || `The request failed (${response.status}).`,
      fieldErrors: envelope?.code === "VALIDATION_FAILED" ? toFieldErrors(envelope.data) : [],
    });
  }
  return (envelope?.data ?? (undefined as unknown)) as T;
}

/* ------------------------------------------------------------------------------------------ */
/* Credentials                                                                                 */
/* ------------------------------------------------------------------------------------------ */

let refreshing: Promise<string | null> | null = null;

/** Swaps the refresh token for a new access token (one call at a time). `null` = signed out. */
export function refreshAccount(): Promise<string | null> {
  refreshing ??= (async () => {
    const session = currentAccount();
    if (!session) return null;
    try {
      const dto = await send<AuthDto>(
        "/auth/refresh",
        { method: "POST", body: { refreshToken: session.refreshToken } },
        null,
      );
      replaceAccountSession(dto);
      return dto.accessToken;
    } catch (error) {
      // the refresh token itself was refused: the account is signed out. A network blip is not.
      if (isApiError(error) && !error.isNetwork && error.status < 500) clearAccountSession();
      return null;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

let startingGuest: Promise<string> | null = null;

/** The anonymous booking token, requested once and reused until it lapses. */
export function ensureGuestToken(): Promise<string> {
  const existing = freshGuestSession();
  if (existing) return Promise.resolve(existing.accessToken);
  startingGuest ??= send<GuestDto>("/auth/guest", { method: "POST", body: {} }, null)
    .then((dto) => {
      saveGuestSession(dto);
      return dto.accessToken;
    })
    .finally(() => {
      startingGuest = null;
    });
  return startingGuest;
}

async function tokenFor(auth: AuthKind): Promise<string | null> {
  switch (auth) {
    case "none":
      return null;
    case "guest":
      return ensureGuestToken();
    case "lookup": {
      const session = freshLookupSession();
      if (!session) throw UNAUTHENTICATED("Your session has expired. Please find your appointment again.", "SESSION_EXPIRED");
      return session.accessToken;
    }
    case "account": {
      const session = currentAccount();
      if (!session) throw UNAUTHENTICATED("Please sign in to continue.");
      if (isAccessFresh(session)) return session.accessToken;
      const renewed = await refreshAccount();
      if (!renewed) throw UNAUTHENTICATED("Your session has expired. Please sign in again.", "SESSION_EXPIRED");
      return renewed;
    }
  }
}

/** A 401 on a call that carried a token: get a new one if that is possible. */
async function recoverToken(auth: AuthKind): Promise<string | null> {
  if (auth === "account") return refreshAccount();
  if (auth === "guest") {
    clearGuestSession();
    return ensureGuestToken().catch(() => null);
  }
  return null;
}

/**
 * Calls the backend and returns `data`. Failures throw `ApiError`. A 401 on an authenticated call
 * renews the credential once and retries.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? "none";
  const token = await tokenFor(auth);
  try {
    return await send<T>(path, options, token);
  } catch (error) {
    if (isApiError(error) && error.isUnauthorized && auth !== "none" && token) {
      const renewed = await recoverToken(auth);
      if (renewed && renewed !== token) return send<T>(path, options, renewed);
    }
    throw error;
  }
}

export const get = <T>(path: string, options: Omit<RequestOptions, "method" | "body"> = {}) =>
  request<T>(path, { ...options, method: "GET" });

export const post = <T>(path: string, body: unknown, options: Omit<RequestOptions, "method" | "body"> = {}) =>
  request<T>(path, { ...options, method: "POST", body: body ?? {} });
