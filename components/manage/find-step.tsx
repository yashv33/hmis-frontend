"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api/errors";
import { formatMobile, isValidMobile, mobileDigits } from "@/lib/booking/patient";
import { REFERENCE_PATTERN, manageStore, normalizeReference, requestLookupCode } from "@/lib/manage/store";
import { ManagePage, PinnedAction } from "./manage-page";

const NOTICE = "rounded-sm bg-warning-50 px-4 py-4 font-heading text-typo-md text-warning-600";

/**
 * Manage step 1 of 4 — Figma G-02.01 "Find Your Appointment" (desktop 170:57807, mobile 170:58162;
 * Not Found 177:72109 / 177:72416). The appointment is found by reference and the mobile number
 * used for booking; the same answer ("couldn't find…") covers a wrong reference and a wrong number.
 * The backend only says so after the code sent to the mobile is verified, so the Not Found state
 * is shown when the Verify step sends the visitor back here, with both fields still filled in.
 */
export function FindAppointmentStep() {
  const router = useRouter();
  const ids = useId();
  const session = manageStore.useStore();
  // What was typed here; until then the fields show what the session holds (the Not Found state).
  const [typed, setTyped] = useState<{ reference?: string; mobile?: string }>({});
  const [errors, setErrors] = useState<{ reference?: string; mobile?: string }>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const reference = typed.reference ?? session.reference;
  const mobile = typed.mobile ?? session.mobile;
  const notFound = session.notice === "not-found";
  const shown = notFound
    ? { reference: "Check the appointment reference", mobile: "This number doesn't match the booking" }
    : errors;

  const edit = (patch: { reference?: string; mobile?: string }) => {
    setTyped((current) => ({ ...current, ...patch }));
    setErrors({});
    setFormError("");
    if (session.notice) manageStore.update({ notice: null });
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const ref = normalizeReference(reference);
    const digits = mobileDigits(mobile);
    const next = {
      reference: !ref
        ? "Enter your appointment reference."
        : REFERENCE_PATTERN.test(ref)
          ? undefined
          : "Check the appointment reference",
      mobile: isValidMobile(digits) ? undefined : "Enter a valid 10-digit mobile number.",
    };
    setErrors(next);
    setFormError("");
    if (session.notice) manageStore.update({ notice: null });
    if (next.reference || next.mobile) {
      document.getElementById(next.reference ? `${ids}-reference` : `${ids}-mobile`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await requestLookupCode(ref, digits);
      router.push("/manage-appointment/verify");
    } catch (failure) {
      setFormError(errorMessage(failure, "We couldn't send the code. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ManagePage
      step={1}
      title="Find Your Appointment"
      description="Enter your appointment reference and the mobile number used for booking."
      crumb="Find Your Appointment"
      label="Find your appointment"
      actionBar="single"
      onSubmit={submit}
    >
      <div className="flex flex-col gap-6">
        {notFound && (
          <p role="alert" className={NOTICE}>
            We couldn&apos;t find an appointment with these details. Check the reference and the mobile number
            used for booking, then try again.
          </p>
        )}
        {session.notice === "expired" && (
          <p role="alert" className={NOTICE}>
            For your security, please find your appointment again to continue.
          </p>
        )}
        {formError && (
          <p role="alert" className={NOTICE}>
            {formError}
          </p>
        )}
        <Input
          id={`${ids}-reference`}
          label="Appointment Reference"
          required
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="e.g. APT000123"
          value={reference}
          error={shown.reference}
          onChange={(event) => edit({ reference: event.target.value })}
        />
        <Input
          id={`${ids}-mobile`}
          label="Booking Contact Mobile Number"
          required
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="+91 Mobile number"
          value={formatMobile(mobileDigits(mobile))}
          error={shown.mobile}
          onChange={(event) => edit({ mobile: mobileDigits(event.target.value) })}
        />
        <p className="font-paragraph text-typo-md text-pneutral-700">
          We&apos;ll send a one-time code to this number to confirm it&apos;s you.
        </p>
      </div>
      <PinnedAction>
        <Button type="submit" size="lg" shape="responsive" loading={busy} className="w-full lg:w-[199px]">
          Find Appointment
        </Button>
      </PinnedAction>
    </ManagePage>
  );
}
