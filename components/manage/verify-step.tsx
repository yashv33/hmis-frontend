"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { FormActions } from "@/components/booking/form-parts";
import { OtpInput } from "@/components/ui/otp-input";
import { lookupAppointment } from "@/lib/api/appointments";
import { CODE } from "@/lib/api/codes";
import { errorMessage, hasCode } from "@/lib/api/errors";
import { verifyOtp } from "@/lib/api/otp";
import { OTP_LENGTH } from "@/lib/booking/patient";
import { rememberAppointment } from "@/lib/manage/appointment";
import { appointmentNotFound, manageStore, requestLookupCode, type ManageSession } from "@/lib/manage/store";
import { useSecondsUntil } from "@/lib/manage/use-countdown";
import { useManageGuard } from "@/lib/manage/use-manage-guard";
import { ManagePage, ManageSkeleton } from "./manage-page";

const TITLE = "Verify Your Mobile Number";

/** "00:30" — the time left before a new code may be asked for. */
const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

/** The message under the code field for a failed `POST /otp/verify`. */
const otpProblem = (error: unknown) =>
  hasCode(error, CODE.otpInvalid)
    ? "Incorrect code. Please check and try again."
    : errorMessage(error, "We couldn't check that code. Please try again.");

/**
 * Manage step 2 of 4 — Figma G-02.02 "Verify Your Mobile Number" (desktop 170:58266, mobile
 * 170:58624; Invalid OTP 177:71683 / 177:72017). The OTP field has the four designed states (empty,
 * typing, complete ✓, error) and the resend timer ("Resend OTP in 00:30" → "Didn't receive the
 * code? Resend OTP"). The code is sent and checked by the backend (`/otp/send`, `/otp/verify`; in
 * development it is always 123456); once it is right, `lookupAppointment` opens the appointment.
 */
export function VerifyMobileStep() {
  const session = useManageGuard("verify");
  if (!session) return <ManageSkeleton step={2} title={TITLE} />;
  return <VerifyMobileForm session={session} />;
}

function VerifyMobileForm({ session }: { session: ManageSession }) {
  const router = useRouter();
  const ids = useId();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);
  const [status, setStatus] = useState(`A code was sent to ${session.maskedTarget}.`);
  const seconds = useSecondsUntil(session.resendAt);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (otp.length !== OTP_LENGTH) {
      setError(`Enter the ${OTP_LENGTH}-digit code.`);
      document.getElementById(`${ids}-otp`)?.focus();
      return;
    }
    setBusy("verify");
    try {
      const proof = await verifyOtp(session.otpId, otp);
      const found = await lookupAppointment({
        ref: session.reference,
        mobile: session.mobile,
        otpVerificationToken: proof.verificationToken,
      });
      rememberAppointment(found.appointment);
      manageStore.update({ verified: true, notice: null });
      // Replace, so Back from the details returns to "Find Your Appointment", not to this page.
      router.replace("/manage-appointment/details");
    } catch (failure) {
      if (hasCode(failure, CODE.appointmentNotFound)) {
        appointmentNotFound();
        router.replace("/manage-appointment");
        return;
      }
      setError(otpProblem(failure));
      document.getElementById(`${ids}-otp`)?.focus();
    } finally {
      setBusy(null);
    }
  }

  async function resend() {
    if (busy) return;
    setBusy("resend");
    setError("");
    try {
      await requestLookupCode(session.reference, session.mobile, { reuse: false });
      setOtp("");
      setStatus(`A new code was sent to ${session.maskedTarget}.`);
    } catch (failure) {
      setError(errorMessage(failure, "We couldn't send a new code. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <ManagePage
      step={2}
      title={TITLE}
      description={`Enter the one-time code sent to ${session.maskedTarget}.`}
      crumb="Verify Your Mobile Number"
      label="Verify your mobile number"
      actionBar
      onSubmit={submit}
    >
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
      <div className="flex flex-col gap-2">
        <OtpInput
          id={`${ids}-otp`}
          value={otp}
          error={error || undefined}
          onChange={(digits) => {
            setOtp(digits);
            setError("");
          }}
        />
        {seconds > 0 ? (
          <p className="font-paragraph text-typo-md text-pneutral-700">Resend OTP in {clock(seconds)}</p>
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 font-paragraph text-typo-md text-pneutral-700">
            Didn&apos;t receive the code?
            <button
              type="button"
              disabled={busy !== null}
              onClick={resend}
              className="rounded-xsm font-heading font-medium text-primary-800 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-700 disabled:opacity-60"
            >
              Resend OTP
            </button>
          </p>
        )}
      </div>
      <FormActions
        bar="roomy"
        onBack={() => router.push("/manage-appointment")}
        continueLabel="Verify OTP"
        loading={busy === "verify"}
      />
    </ManagePage>
  );
}
