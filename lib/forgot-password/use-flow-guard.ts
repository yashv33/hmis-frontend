"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useFlow, type FlowState } from "./flow-store";

type Step = "verify" | "reset" | "success";

/** What each screen can rely on once `useFlowGuard` lets it render. */
export type VerifyFlow = FlowState & { mobile: string; otpId: string };
export type ResetFlow = FlowState & { mobile: string; verificationToken: string };
export type SuccessFlow = FlowState & { mobile: string };

const START = "/forgot-password";
const VERIFY = "/forgot-password/verify";

/**
 * Where a visitor belongs when the flow hasn't reached `step`, or `null` when it has. Each step only
 * adds to what the one before it left in the store and nothing is taken away until the success
 * screen opens, so a screen never loses its right to be shown while the visitor is moving on from it.
 */
function redirectFor(step: Step, flow: FlowState): string | null {
  if (!flow.mobile) return START;
  switch (step) {
    case "verify":
      return flow.otpId ? null : START;
    case "reset":
      if (flow.verificationToken) return null;
      return flow.otpId ? VERIFY : START;
    case "success":
      return flow.resetComplete ? null : START;
  }
}

/**
 * Guards the screens after the first. Opening one directly (a bookmark, a new tab, Back after the
 * reset) sends the visitor to the step they skipped. Returns `null` until the screen may render,
 * including the render before the session's flow has been read.
 */
export function useFlowGuard(step: "verify"): VerifyFlow | null;
export function useFlowGuard(step: "reset"): ResetFlow | null;
export function useFlowGuard(step: "success"): SuccessFlow | null;
export function useFlowGuard(step: Step): FlowState | null {
  const router = useRouter();
  const hydrated = useHydrated();
  const flow = useFlow();
  const redirect = hydrated ? redirectFor(step, flow) : null;

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  return hydrated && !redirect ? flow : null;
}
