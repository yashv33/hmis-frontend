"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { BookingHelpCard } from "@/components/layout/booking-help-card";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { StatusBadge } from "@/components/ui/status-badge";
import { bookAppointment, newIdempotencyKey, quoteAppointment } from "@/lib/api/appointments";
import { CODE } from "@/lib/api/codes";
import { errorMessage, hasCode, isApiError } from "@/lib/api/errors";
import { useRequest } from "@/lib/api/use-request";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { formatMobile } from "@/lib/booking/patient";
import {
  BOOKING_ROUTES,
  bookingForLabel,
  bookingPayload,
  consultationModeLabel,
  consultationTypeLabel,
  previousStep,
  updateBooking,
  type BookingDraft,
} from "@/lib/booking/store";
import { useStepGuard } from "@/lib/booking/use-step-guard";
import { hospitalName } from "@/lib/find-doctor/doctors";
import type { Doctor } from "@/lib/find-doctor/types";
import { BookingHeader } from "./booking-header";
import { BookingLayout, BookingSkeleton, bookingCard } from "./booking-layout";
import { ChargesCard } from "./charges-card";
import { ConsentCheckbox } from "./consent-checkbox";
import { FieldError, FormActions, StepError } from "./form-parts";
import { SummaryRow, SummarySection } from "./summary-parts";

const TITLE = "Appointment Booking Summary";

/**
 * Step 4 of 4 (Review and confirm) — Figma G-01.06 "Appointment Booking Summary" (desktop 131:26389,
 * mobile 131:26895; Someone Else 184:76522 / 184:76966). Patient, appointment and contact details
 * with Edit links, the consultation charges, and the consent that "Confirm Appointment" needs.
 * The backend prices and checks the booking (`POST /appointments/quote`: who the patient resolves to,
 * the charges, whether the slot is still free) and "Confirm Appointment" books it
 * (`POST /appointments`). Nothing is paid online: the fee is paid at the hospital.
 */
export function ReviewStep() {
  const guard = useStepGuard("review");
  if (!guard) return <BookingSkeleton step={4} title={TITLE} />;
  return <ReviewForm doctor={guard.doctor} draft={guard.draft} />;
}

type Problem = { title: string; message: string; action?: { label: string; href: string } };

const EXPIRED_NOTICE = "Your mobile number verification has expired. Verify the mobile number again to continue.";

function ReviewForm({ doctor, draft }: { doctor: Doctor; draft: BookingDraft }) {
  const router = useRouter();
  const ids = useId();
  const [error, setError] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const patient = draft.patient!;
  const payload = bookingPayload(draft);

  // What the backend makes of this booking: the resolved patient, the charges, the slot's state.
  const quote = useRequest(payload ? `quote|${JSON.stringify(payload)}` : null, (signal) =>
    quoteAppointment(payload!, signal),
  );
  const quoted = quote.data;

  // The mobile check lapsed: the person verifies the mobile again on the Patient details step.
  const proofLapsed = quote.failed && hasCode(quote.error, CODE.otpNotVerified);
  useEffect(() => {
    if (!proofLapsed) return;
    updateBooking({ patient: null, notice: EXPIRED_NOTICE });
    router.replace(BOOKING_ROUTES.patient);
  }, [proofLapsed, router]);

  const back = () => router.push(BOOKING_ROUTES[previousStep("review", draft) ?? "patient"]);

  const slotGone = quoted?.slotAvailable === false;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!draft.consent) {
      setError("Confirm that the details are correct to continue.");
      document.getElementById(`${ids}-consent`)?.focus();
      return;
    }
    if (!payload || !quoted || slotGone) return;

    // One key per distinct booking: a double click or a retry after a lost answer returns the same
    // appointment instead of booking twice; changing anything in the booking needs a new key.
    const fingerprint = JSON.stringify(payload);
    let key = draft.idempotencyKey;
    if (!key || draft.idempotencyFor !== fingerprint) {
      key = newIdempotencyKey();
      updateBooking({ idempotencyKey: key, idempotencyFor: fingerprint });
    }

    setSubmitting(true);
    setProblem(null);
    try {
      const confirmation = await bookAppointment({ ...payload, consentAccepted: true }, key);
      updateBooking({ confirmation });
      router.push(BOOKING_ROUTES.confirmation);
    } catch (failure) {
      if (hasCode(failure, CODE.otpNotVerified)) {
        updateBooking({ patient: null, notice: EXPIRED_NOTICE });
        router.replace(BOOKING_ROUTES.patient);
        return;
      }
      if (hasCode(failure, CODE.slotUnavailable)) {
        setProblem({
          title: "This time slot is no longer available",
          message: "Someone else booked it while you were reviewing. Choose another time and we'll hold your other details.",
          action: { label: "Choose another time", href: BOOKING_ROUTES.details },
        });
      } else if (hasCode(failure, CODE.followUpNotEligible, CODE.referralNotEligible, "VERIFICATION_REQUIRED")) {
        setProblem({
          title: "This appointment can't be booked as chosen",
          message: errorMessage(failure),
          action: { label: "Change consultation", href: BOOKING_ROUTES.details },
        });
      } else {
        setProblem({
          title: "We couldn't confirm your appointment",
          message:
            errorMessage(failure) +
            (isApiError(failure) && failure.isNetwork ? " You won't be booked twice if you try again." : ""),
        });
      }
      statusRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Find a Doctor", href: "/find-doctor" },
          { label: "Review and Confirm" },
        ]}
      />
      <BookingHeader step={4} title={TITLE} description="Check the details and charges, then confirm your appointment." />

      <BookingLayout
        rail={
          <>
            <ChargesCard charges={quoted?.charges ?? null} />
            <BookingHelpCard />
          </>
        }
      >
        <form noValidate onSubmit={onSubmit} aria-label="Booking summary" className={bookingCard({ gap: 8, mobileBottom: 6 })}>
          <SummarySection
            title="Patient Details"
            editLabel="Edit patient details"
            onEdit={() => router.push(BOOKING_ROUTES.patient)}
          >
            <SummaryRow label="Patient Name" value={quoted?.patient.name ?? patient.name} />
            {(quoted?.patient.uhid ?? patient.uhid) ? (
              <SummaryRow label="UHID" value={(quoted?.patient.uhid ?? patient.uhid)!} />
            ) : (
              <SummaryRow label="Temporary Registration ID" mobileLabel="Temporary ID" value="Generated on confirmation" />
            )}
            <SummaryRow
              label="Patient Registration Status"
              mobileLabel="Registration Status"
              value={
                (quoted ? quoted.patient.registrationStatus === "REGISTERED" : patient.status === "existing")
                  ? "Existing Patient"
                  : "New Patient"
              }
            />
            <SummaryRow label="Booking For" value={bookingForLabel(draft)} last />
          </SummarySection>

          <SummarySection
            title="Appointment Details"
            editLabel="Edit appointment details"
            onEdit={() => router.push(BOOKING_ROUTES.details)}
          >
            <SummaryRow label="Doctor Name" value={doctor.name} />
            <SummaryRow label="Hospital Name" value={hospitalName(draft.hospital ?? doctor.hospital)} />
            <SummaryRow label="Consultation Type" value={consultationTypeLabel(draft.consultationType)} />
            <SummaryRow label="Consultation Mode" value={consultationModeLabel(draft.mode)} />
            <SummaryRow label="Appointment Date" value={draft.date ? formatDate(draft.date) : "—"} />
            <SummaryRow label="Appointment Time" value={draft.time ? formatTime(draft.time) : "—"} last />
          </SummarySection>

          <SummarySection title="Booking Contact">
            <SummaryRow
              label="Booking Contact Mobile"
              mobileLabel="Mobile"
              value={
                <>
                  {formatMobile(patient.mobile)}
                  <StatusBadge tone="success" dot={false}>
                    Verified
                  </StatusBadge>
                </>
              }
              last
            />
          </SummarySection>

          <ChargesCard charges={quoted?.charges ?? null} className="lg:hidden" />

          {quote.failed && !proofLapsed && (
            <StepError
              title="We couldn't check this booking"
              onRetry={hasCode(quote.error, CODE.followUpNotEligible, CODE.referralNotEligible, "VERIFICATION_REQUIRED") ? undefined : quote.retry}
            >
              {errorMessage(quote.error, "Something went wrong while contacting TiaMeds. Please try again.")}
            </StepError>
          )}
          {slotGone && (
            <StepError
              title="This time slot is no longer available"
              onRetry={() => router.push(BOOKING_ROUTES.details)}
              retryLabel="Choose another time"
            >
              Someone else booked it while you were reviewing. Choose another time and we&apos;ll keep your other details.
            </StepError>
          )}
          {problem && (
            <StepError
              title={problem.title}
              onRetry={problem.action ? () => router.push(problem.action!.href) : undefined}
              retryLabel={problem.action?.label}
            >
              {problem.message}
            </StepError>
          )}

          <div className="flex flex-col gap-2">
            <ConsentCheckbox
              id={`${ids}-consent`}
              checked={draft.consent}
              invalid={Boolean(error)}
              describedBy={error ? `${ids}-consent-error` : undefined}
              onChange={(consent) => {
                setError("");
                updateBooking({ consent });
              }}
            >
              I confirm these details are correct and agree to TiaMeds&apos; appointment, rescheduling and
              cancellation terms.
            </ConsentCheckbox>
            {error && <FieldError id={`${ids}-consent-error`}>{error}</FieldError>}
          </div>

          <p ref={statusRef} tabIndex={-1} className="sr-only outline-none" />
          <FormActions
            onBack={back}
            continueLabel="Confirm Appointment"
            loading={submitting}
            continueDisabled={!quoted || slotGone}
          />
        </form>
      </BookingLayout>
    </>
  );
}
