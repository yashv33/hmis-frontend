"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatClock, useCountdown } from "./use-countdown";

type ResendOtpProps = {
  /** How long the backend asks a visitor to wait before another code (`resendAfterSeconds`). */
  cooldownSeconds: number;
  /**
   * Asks for a new code. Resolves `true` once one was sent, which restarts the countdown, and
   * `false` when it was not — the caller shows why. It should not reject.
   */
  onResend: () => Promise<boolean>;
};

/**
 * Figma "Resend Timer": "Resend OTP in 00:30" counts down, then becomes
 * "Didn't receive the code?" + a "Resend OTP" text button (which restarts it).
 */
export function ResendOtp({ cooldownSeconds, onResend }: ResendOtpProps) {
  const { remaining, ready, restart } = useCountdown(cooldownSeconds);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleResend() {
    setPending(true);
    try {
      if (await onResend()) {
        setSent(true);
        restart();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {ready ? (
        <>
          <p className="font-paragraph text-typo-md text-pneutral-700">
            Didn&apos;t receive the code?
          </p>
          <Button
            variant="text"
            size="md"
            shape="responsive"
            loading={pending}
            onClick={handleResend}
          >
            Resend OTP
          </Button>
        </>
      ) : (
        // Not live: it changes every second. The status below announces the changes that matter.
        <p className="font-paragraph text-typo-md text-pneutral-700">
          Resend OTP in {formatClock(remaining)}
        </p>
      )}
      <span role="status" className="sr-only">
        {ready ? "You can now request a new code." : sent ? "A new code has been sent." : ""}
      </span>
    </div>
  );
}
