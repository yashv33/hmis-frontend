import { useSyncExternalStore } from "react";
import { formatMobile } from "@/lib/login/validation";

/**
 * What the four forgot-password screens hand to each other: the account's number, the reset code the
 * backend issued and the proof that it was entered correctly. Kept in memory and mirrored to
 * sessionStorage, so a refresh in the middle of the flow doesn't lose it (it is per tab, and gone
 * when the tab closes).
 */
export type FlowState = {
  /** The account's mobile number, 10 digits: the `identifier` every call of the flow sends. */
  mobile: string | null;
  /** The reset code the backend issued (`otpId`). A resend replaces it. */
  otpId: string | null;
  /** Where the code went, as the backend prints it: "+91 98XXX XX210". */
  maskedTarget: string | null;
  /** Seconds the backend asks a visitor to wait before another code (`resendAfterSeconds`). */
  resendAfterSeconds: number | null;
  /** Proof that the code was entered correctly. `reset-password` spends it; it lapses after 15 minutes. */
  verificationToken: string | null;
  resetComplete: boolean;
};

const STORAGE_KEY = "hmis.forgot-password.flow";
const EMPTY: FlowState = {
  mobile: null,
  otpId: null,
  maskedTarget: null,
  resendAfterSeconds: null,
  verificationToken: null,
  resetComplete: false,
};

/** The backend's default (`app.otp.resend-seconds`), used only when a stored flow lacks `resendAfterSeconds`. */
export const DEFAULT_RESEND_SECONDS = 30;

let current: FlowState | null = null;
const listeners = new Set<() => void>();

const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);
const positive = (value: unknown) => (typeof value === "number" && value > 0 ? value : null);

function load(): FlowState {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const saved: unknown = raw ? JSON.parse(raw) : null;
    if (saved && typeof saved === "object") {
      const stored = saved as Record<string, unknown>;
      return {
        mobile: text(stored.mobile),
        otpId: text(stored.otpId),
        maskedTarget: text(stored.maskedTarget),
        resendAfterSeconds: positive(stored.resendAfterSeconds),
        verificationToken: text(stored.verificationToken),
        resetComplete: stored.resetComplete === true,
      };
    }
  } catch {
    // sessionStorage can be blocked (private mode) — the in-memory copy still works.
  }
  return EMPTY;
}

function getSnapshot(): FlowState {
  if (current === null) current = load();
  return current;
}

function commit(next: FlowState) {
  current = next;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore, see above
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The flow right now, for event handlers (components read it with `useFlow`). */
export const getFlow = getSnapshot;

/** Writes the fields in `patch`; a patch that changes nothing notifies no one. */
export function updateFlow(patch: Partial<FlowState>) {
  const state = getSnapshot();
  const next = { ...state, ...patch };
  if ((Object.keys(next) as (keyof FlowState)[]).some((key) => next[key] !== state[key])) {
    commit(next);
  }
}

export function useFlow(): FlowState {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

/**
 * The number to show: where the code went as the backend prints it ("+91 98XXX XX210"), else the
 * number that was typed, formatted ("+91 98765 43210").
 */
export function displayMobile(flow: Pick<FlowState, "mobile" | "maskedTarget">): string {
  return flow.maskedTarget ?? (flow.mobile ? formatMobile(flow.mobile) : "");
}
