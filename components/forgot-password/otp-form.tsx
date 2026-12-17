"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { DetailRows } from "@/components/flow/detail-rows";
import { FlowActions } from "@/components/flow/flow-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { OtpInput } from "@/components/ui/otp-input";
import { forgotPassword } from "@/lib/api/auth";
import { CODE } from "@/lib/api/codes";
import { errorMessage, hasCode } from "@/lib/api/errors";
import { verifyOtp } from "@/lib/api/otp";
import {
  DEFAULT_RESEND_SECONDS,
  displayMobile,
  updateFlow,
} from "@/lib/forgot-password/flow-store";
import { useFlowGuard, type VerifyFlow } from "@/lib/forgot-password/use-flow-guard";
import { validateOtp } from "@/lib/forgot-password/validation";
import { ResendOtp } from "./resend-otp";

const INCORRECT_CODE = "Incorrect code. Please check and try again.";

/**
 * Screen B — "R-01.01B Verify OTP" (+ "Resend Available").
 * One 6-digit field, a resend countdown, and Verify OTP → /forgot-password/reset. Without a code
 * having been sent (the flow's first screen) the visitor is sent back to it.
 */
export function OtpForm() {
  const flow = useFlowGuard("verify");
  return flow ? <OtpFormBody flow={flow} /> : null;
}

function OtpFormBody({ flow }: { flow: VerifyFlow }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const mobile = displayMobile(flow);

  // The code field is the only thing to do here, so it gets focus on arrival.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // A page that is left is hidden, not unmounted (Cache Components keeps its state): a typed code
  // or a spinner must not be waiting when the visitor comes back.
  useLayoutEffect(() => {
    return () => {
      setOtp("");
      setError(undefined);
      setSubmitting(false);
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const message = validateOtp(otp);
    setError(message);
    if (message) {
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const verified = await verifyOtp(flow.otpId, otp);
      updateFlow({ verificationToken: verified.verificationToken });
      // Stay in the loading state until the next screen has taken over.
      router.push("/forgot-password/reset");
    } catch (failure) {
      // OTP_EXPIRED ("This code has expired…") and OTP_ATTEMPTS_EXCEEDED ("Too many incorrect
      // attempts…") both end with "request a new code", which is what Resend OTP does.
      setError(hasCode(failure, CODE.otpInvalid) ? INCORRECT_CODE : errorMessage(failure));
      setSubmitting(false);
      inputRef.current?.focus();
    }
  }

  /** Sends a fresh code (a new `otpId`, which replaces the old one). `false` when it could not. */
  async function handleResend() {
    try {
      const sent = await forgotPassword(flow.mobile);
      updateFlow({
        otpId: sent.otpId,
        maskedTarget: sent.maskedTarget,
        resendAfterSeconds: sent.resendAfterSeconds,
        verificationToken: null,
      });
      setOtp("");
      setError(undefined);
      inputRef.current?.focus();
      return true;
    } catch (failure) {
      // Includes 429 OTP_RESEND_TOO_SOON: "Please wait 30 seconds before asking for another code."
      setError(errorMessage(failure));
      inputRef.current?.focus();
      return false;
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-busy={submitting}
      className="flex flex-col gap-6"
    >
      <DetailRows rows={[{ label: "Mobile Number", value: mobile }]} />

      <div className="flex flex-col gap-3 rounded-sm bg-secondary-50 p-4">
        <p id="otp-intro" className="font-paragraph text-typo-md text-pneutral-900">
          Enter the 6-digit code sent to {mobile}.
        </p>
        <OtpInput
          ref={inputRef}
          value={otp}
          onChange={(digits) => {
            setOtp(digits);
            setError(undefined);
          }}
          error={error}
          readOnly={submitting}
          aria-describedby="otp-intro"
        />
        <ResendOtp
          cooldownSeconds={flow.resendAfterSeconds ?? DEFAULT_RESEND_SECONDS}
          onResend={handleResend}
        />
      </div>

      <FlowActions>
        <Button href="/forgot-password" variant="outlined" shape="responsive">
          Back
        </Button>
        <Button
          type="submit"
          shape="responsive"
          iconRight={<Icon name="arrow-right-outline" />}
          loading={submitting}
          className="flex-1 lg:flex-none"
        >
          Verify OTP
        </Button>
      </FlowActions>
    </form>
  );
}
