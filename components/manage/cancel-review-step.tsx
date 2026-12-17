"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormActions, StepError } from "@/components/booking/form-parts";
import { Icon } from "@/components/ui/icon";
import { cancelAppointment, fetchAppointment } from "@/lib/api/appointments";
import { CODE } from "@/lib/api/codes";
import { errorMessage, hasCode } from "@/lib/api/errors";
import type { AppointmentView } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { hospitalName } from "@/lib/find-doctor/doctors";
import { useRedirect } from "@/lib/hooks/use-redirect";
import { knownAppointment, loadAppointment, rememberAppointment } from "@/lib/manage/appointment";
import { OTHER_REASON, cancelStore, reasonLabel } from "@/lib/manage/drafts";
import { refreshManage } from "@/lib/manage/store";
import { useLeaveIfAccessLost, useManageLoad } from "@/lib/manage/use-manage-guard";
import { ManagePage, ManageWaiting, Row, Rows } from "./manage-page";
import { NotAvailable } from "./not-available";

const TITLE = "Review Appointment Cancellation";

/**
 * Manage step 4 of 4 — Figma G-03.05 "Review Appointment Cancellation" (desktop 170:64557, mobile
 * 170:64929) and G-03.06 "Cancelling Appointment" (170:65545 / 170:65862): the appointment and the
 * reason, then the yellow "Are you sure…" confirmation. Nothing is paid online, so there are no
 * payment or refund details. Confirming shows the processing state, then the success page; if the
 * backend refuses (the cancellation period ended meanwhile) "Cancellation Not Available" says why.
 */
export function CancelReviewStep() {
  const view = useManageLoad("appointment", loadAppointment, knownAppointment);
  const router = useRouter();
  const leaveIfAccessLost = useLeaveIfAccessLost();
  const draft = cancelStore.useStore();
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [refusal, setRefusal] = useState<string | null>(null);

  const appointment = view.status === "ready" ? view.data : null;
  const missing = appointment !== null && (draft.reference !== appointment.appointmentRef || !draft.reason);
  useRedirect(missing, "/manage-appointment/cancel");
  if (view.status !== "ready") return <ManageWaiting step={4} title={TITLE} view={view} />;
  if (missing) return <ManageWaiting step={4} title={TITLE} view={{ status: "waiting" }} />;
  const a = view.data;
  if (refusal !== null) return <NotAvailable action="cancel" reason={refusal} appointment={a} />;

  if (cancelling) {
    return (
      <ManagePage as="div" step={4} title="Cancel Appointment" crumb="Cancel Appointment" label="Cancelling appointment">
        <div role="status" className="flex flex-col items-center gap-4 rounded-sm bg-danger-50 p-6 text-center">
          <Icon name="loading-ring" className="animate-spin motion-reduce:animate-none" />
          <h2 className="font-heading text-h6 font-semibold text-pneutral-900">Cancelling Appointment…</h2>
          <p className="font-paragraph text-typo-md text-pneutral-900">Please wait while we process your request.</p>
        </div>
      </ManagePage>
    );
  }

  const cancelled = (result: AppointmentView) => {
    rememberAppointment(result);
    refreshManage();
    router.replace("/manage-appointment/cancel/success");
  };

  const confirm = async (event: FormEvent) => {
    event.preventDefault();
    setCancelling(true);
    setError("");
    try {
      const done = await cancelAppointment(a.appointmentRef, {
        reason: draft.reason,
        otherReason: draft.reason === OTHER_REASON ? draft.other.trim() : undefined,
      });
      cancelled(done.appointment);
    } catch (problem) {
      setCancelling(false);
      if (leaveIfAccessLost(problem)) return;
      if (hasCode(problem, CODE.cancellationNotAllowed)) {
        // An earlier attempt may have gone through although its answer was lost: look.
        const fresh = await fetchAppointment(a.appointmentRef).catch(() => null);
        if (fresh?.status === "CANCELLED") return cancelled(fresh);
        setRefusal(errorMessage(problem));
        return;
      }
      setError(errorMessage(problem, "We couldn't cancel your appointment. Please try again."));
    }
  };

  return (
    <ManagePage
      step={4}
      title={TITLE}
      crumb="Review Appointment Cancellation"
      label="Review appointment cancellation"
      actionBar="stacked"
      onSubmit={confirm}
    >
      <Rows>
        <Row label="Appointment Reference" value={a.appointmentRef} />
        <Row label="Patient Name" value={a.patient.name} />
        <Row label="Doctor Name" value={a.doctor.name} />
        <Row label="Hospital Name" value={hospitalName(a.hospital.city)} />
        <Row label="Appointment Date" value={formatDate(a.date)} />
        <Row label="Appointment Time" value={formatTime(a.time)} />
        <Row label="Cancellation Reason" value={reasonLabel(draft)} last />
      </Rows>

      <p className="rounded-sm bg-danger-50 p-4 font-heading text-h6 font-semibold text-pneutral-900">
        Are you sure you want to cancel this appointment?
      </p>

      {error && <StepError title="We couldn't cancel your appointment">{error}</StepError>}

      <FormActions
        onBack={() => router.push("/manage-appointment/details")}
        backLabel="Keep Appointment"
        continueLabel="Confirm Cancellation"
        bar="roomy"
        // Figma's row (178px + 153px at 375) cuts "Confirm Cancellation" off; under 640px they stack.
        stackOnNarrow
      />
    </ManagePage>
  );
}
