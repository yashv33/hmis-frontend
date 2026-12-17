"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormActions, StepError } from "@/components/booking/form-parts";
import { fetchAppointment, rescheduleAppointment } from "@/lib/api/appointments";
import { CODE } from "@/lib/api/codes";
import { errorMessage, hasCode } from "@/lib/api/errors";
import { consultationTypeText } from "@/lib/api/labels";
import type { AppointmentView } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { hospitalName } from "@/lib/find-doctor/doctors";
import { useRedirect } from "@/lib/hooks/use-redirect";
import { knownAppointment, loadAppointment, rememberAppointment } from "@/lib/manage/appointment";
import { rescheduleStore } from "@/lib/manage/drafts";
import { refreshManage } from "@/lib/manage/store";
import { useLeaveIfAccessLost, useManageLoad } from "@/lib/manage/use-manage-guard";
import { ManagePage, ManageWaiting } from "./manage-page";
import { RescheduleFailed } from "./reschedule-failed";

const TITLE = "Review Rescheduling Details";

/** A table cell: 12px outer padding and an 8px gutter on mobile (Figma 96 / 102.5 / 102.5 text columns). */
const CELL = "px-1 py-3 first:pl-3 last:pr-3 lg:px-4 lg:first:pl-4 lg:last:pr-4";

/** The table's short consultation type: "Follow-up", "Referral", "New". */
const typeLabel = (appointment: AppointmentView) =>
  consultationTypeText(appointment.consultationType).replace(" Consultation", "");

/**
 * Manage step 4 of 4 — Figma G-02.05 "Review Rescheduling Details" (desktop 170:60818, mobile
 * 170:61188): the existing and proposed appointment side by side. Nothing is paid online, so
 * "Confirm Rescheduling" moves the appointment at once (`POST …/reschedule`); the slot was checked
 * on the step before, and checked again by the backend now. If it was taken in the meantime, or the
 * appointment can no longer be moved, "Rescheduling Not Completed" says the original is unchanged.
 */
export function RescheduleReviewStep() {
  const view = useManageLoad("appointment", loadAppointment, knownAppointment);
  const router = useRouter();
  const leaveIfAccessLost = useLeaveIfAccessLost();
  const draft = rescheduleStore.useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failure, setFailure] = useState<{ reason: string | null } | null>(null);

  const appointment = view.status === "ready" ? view.data : null;
  const missing =
    appointment !== null && (draft.reference !== appointment.appointmentRef || !draft.date || !draft.time);
  useRedirect(missing, "/manage-appointment/reschedule");
  if (view.status !== "ready") return <ManageWaiting step={4} title={TITLE} view={view} />;
  if (missing) return <ManageWaiting step={4} title={TITLE} view={{ status: "waiting" }} />;
  const a = view.data;
  const date = draft.date!;
  const time = draft.time!;
  if (failure) return <RescheduleFailed appointment={a} reason={failure.reason} />;

  const moved = (result: AppointmentView) => {
    rememberAppointment(result);
    refreshManage();
    router.replace("/manage-appointment/reschedule/success");
  };

  const confirm = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      moved((await rescheduleAppointment(a.appointmentRef, { date, time })).appointment);
    } catch (problem) {
      if (leaveIfAccessLost(problem)) return;
      if (hasCode(problem, CODE.sameSlot)) {
        // An earlier attempt may have gone through although its answer was lost: look.
        const fresh = await fetchAppointment(a.appointmentRef).catch(() => null);
        if (fresh && fresh.date === date && fresh.time === time && fresh.previous) return moved(fresh);
      }
      if (hasCode(problem, CODE.slotUnavailable)) {
        setFailure({ reason: null });
      } else if (hasCode(problem, CODE.rescheduleNotAllowed, CODE.outsideEligibilityPeriod, CODE.sameSlot)) {
        setFailure({ reason: errorMessage(problem) });
      } else {
        setError(errorMessage(problem, "We couldn't reschedule your appointment. Please try again."));
      }
    } finally {
      setBusy(false);
    }
  };

  const compare: [string, string, string][] = [
    ["Doctor Name", a.doctor.name, a.doctor.name],
    ["Hospital Name", hospitalName(a.hospital.city), hospitalName(a.hospital.city)],
    ["Consultation Type", typeLabel(a), typeLabel(a)],
    ["Appointment Date", formatDate(a.date), formatDate(date)],
    ["Appointment Time", formatTime(a.time), formatTime(time)],
  ];

  return (
    <ManagePage
      step={4}
      title={TITLE}
      description="Check the proposed appointment before you confirm."
      crumb="Review Rescheduling Details"
      label="Review rescheduling details"
      actionBar
      onSubmit={confirm}
    >
      <div className="overflow-hidden rounded-sm border border-pneutral-200">
        <table className="w-full table-fixed border-collapse text-left font-heading text-typo-md font-medium">
          <colgroup>
            <col className="w-[32.8%] lg:w-[32%]" />
            <col className="w-[32.4%] lg:w-[34%]" />
            <col className="w-[34.8%] lg:w-[34%]" />
          </colgroup>
          <thead>
            <tr className="bg-secondary-50 text-typo-sm font-semibold text-pneutral-900">
              <th scope="col" className={cn(CELL, "font-semibold")}>Data Field</th>
              <th scope="col" className={cn(CELL, "font-semibold")}>Existing Appointment</th>
              <th scope="col" className={cn(CELL, "font-semibold")}>Proposed Appointment</th>
            </tr>
          </thead>
          <tbody>
            {compare.map(([field, from, to]) => (
              <tr key={field} className="border-t border-pneutral-200 text-pneutral-900">
                <th scope="row" className={cn(CELL, "font-medium text-pneutral-700")}>{field}</th>
                <td className={CELL}>{from}</td>
                <td className={CELL}>{to}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && (
        <StepError title="We couldn't reschedule your appointment">{error}</StepError>
      )}

      <FormActions
        bar="roomy"
        onBack={() => router.push("/manage-appointment/reschedule")}
        continueLabel="Confirm Rescheduling"
        loading={busy}
      />
    </ManagePage>
  );
}
