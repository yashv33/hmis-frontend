"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CODE } from "@/lib/api/codes";
import { hasCode, isApiError } from "@/lib/api/errors";
import { useRequest } from "@/lib/api/use-request";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useRedirect } from "@/lib/hooks/use-redirect";
import { expireManageSession, manageStore, type ManageSession } from "./store";

const FIND = "/manage-appointment";
const VERIFY = "/manage-appointment/verify";
const DETAILS = "/manage-appointment/details";

/**
 * Which step a visitor belongs on. "verify" is the code page: it needs a code that was sent, and an
 * appointment that is already open goes straight on. "verified" is every page after it: they need
 * the appointment to be open (code verified, or `openAppointment`), else the step that was skipped.
 */
function redirectFor(stage: "verify" | "verified", session: ManageSession): string | null {
  const codeSent = Boolean(session.reference && session.otpId);
  const open = session.verified && Boolean(session.reference);
  if (stage === "verify") return open ? DETAILS : codeSent ? null : FIND;
  return open ? null : codeSent ? VERIFY : FIND;
}

/**
 * Guards the pages after "Find Your Appointment". Returns the session once the page may render, and
 * `null` until then (hydration, or a redirect to the step that was skipped).
 */
export function useManageGuard(stage: "verify" | "verified"): ManageSession | null {
  const hydrated = useHydrated();
  const session = manageStore.useStore();
  const redirect = hydrated ? redirectFor(stage, session) : null;
  useRedirect(redirect !== null, redirect ?? FIND);
  return hydrated && redirect === null ? session : null;
}

/**
 * The backend no longer accepts our credential for this appointment: the token lapsed (401), it was
 * never valid for it (403 `APPOINTMENT_ACCESS_DENIED`) or the reference is unknown (404).
 */
export const accessLost = (error: unknown) =>
  isApiError(error) && (error.status === 401 || error.status === 403 || hasCode(error, CODE.appointmentNotFound));

/** For handlers that call the backend themselves: `true` (after sending the visitor to Find) when access is lost. */
export function useLeaveIfAccessLost() {
  const router = useRouter();
  return (error: unknown) => {
    if (!accessLost(error)) return false;
    expireManageSession();
    router.replace(FIND);
    return true;
  };
}

/**
 * Loads something about the appointment being managed (`name` says what; `load` gets the reference).
 * Requested again whenever the session's `epoch` changes, so it follows every change on the
 * backend. A request that fails because access is gone sends the visitor back to Find.
 */
export function useManageRequest<T>(
  session: ManageSession | null,
  name: string,
  load: (reference: string, signal: AbortSignal) => Promise<T>,
) {
  const router = useRouter();
  const key = session ? `${name}|${session.reference}|${session.epoch}` : null;
  const request = useRequest(key, (signal) => load(session!.reference, signal));
  const lost = request.failed && accessLost(request.error);

  useEffect(() => {
    if (!lost) return;
    expireManageSession();
    router.replace(FIND);
  }, [lost, router]);

  return { ...request, lost };
}

export type ManageLoad<T> =
  | { status: "waiting" }
  | { status: "loading" }
  | { status: "failed"; error: unknown; retry: () => void }
  | { status: "ready"; data: T; session: ManageSession };

/**
 * A page after Find: the guard, then `load`. `waiting` while the page cannot render yet (hydrating
 * or redirecting), `loading` until the first answer, `failed` with a retry. `seed` gives what is
 * already known for the reference, so the page can draw while the fresh answer is on its way.
 */
export function useManageLoad<T>(
  name: string,
  load: (reference: string, signal: AbortSignal) => Promise<T>,
  seed?: (reference: string) => T | null,
): ManageLoad<T> {
  const session = useManageGuard("verified");
  const request = useManageRequest(session, name, load);
  if (!session || request.lost) return { status: "waiting" };
  const data = request.data ?? seed?.(session.reference) ?? null;
  if (data !== null) return { status: "ready", data, session };
  if (request.failed) return { status: "failed", error: request.error, retry: request.retry };
  return { status: "loading" };
}
