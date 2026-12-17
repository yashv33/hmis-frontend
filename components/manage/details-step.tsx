"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { consultationModeText, consultationTypeText } from "@/lib/api/labels";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { hospitalName } from "@/lib/find-doctor/doctors";
import { cancelledOn, knownAppointment, loadAppointment } from "@/lib/manage/appointment";
import { useManageLoad } from "@/lib/manage/use-manage-guard";
import { ManagePage, ManageWaiting, Row, Rows, appointmentStatusBadge } from "./manage-page";

const TITLE = "Appointment Details";

/**
 * Manage step 3 of 4 — Figma G-02.03 "Appointment Details" (desktop 170:58732, mobile 170:59112;
 * New Booking 184:74849, Rescheduled 184:75589) and G-03.08 "Appointment Details – Cancelled"
 * (184:75959). One screen for every state: the rows show the appointment as the backend has it (a
 * rescheduled appointment simply shows its new slot), and a cancelled one explains so above the
 * rows and only offers Back. Whether it can still be rescheduled or cancelled is decided by the
 * backend on the next screen, which explains it ("Rescheduling Not Available") when it cannot.
 *
 * Mobile: the actions close the page in Figma's "Bottom Action Bar" — the three stacked buttons
 * (193px), or the cancelled page's full-width 56px Back (81px) — behind a full-bleed rule.
 */
export function AppointmentDetailsStep() {
  const view = useManageLoad("appointment", loadAppointment, knownAppointment);
  const router = useRouter();
  if (view.status !== "ready") return <ManageWaiting step={3} title={TITLE} view={view} />;

  const a = view.data;
  const open = a.status === "CONFIRMED" || a.status === "RESCHEDULED";
  const patientId = a.patient.uhid
    ? { label: "UHID", value: a.patient.uhid }
    : a.patient.tempRegistrationId
      ? { label: "Provisional Registration ID", value: a.patient.tempRegistrationId }
      : null;

  return (
    <ManagePage
      as="div"
      step={3}
      title={TITLE}
      description="Review your appointment. Available actions depend on its eligibility."
      crumb="Appointment Details"
      label="Appointment details"
    >
      {a.status === "CANCELLED" && a.cancellation && (
        <p className="rounded-sm bg-secondary-50 p-4 font-paragraph text-typo-md text-pneutral-900">
          This appointment was cancelled on {formatDate(cancelledOn(a.cancellation))}.
        </p>
      )}
      <Rows>
        <Row label="Appointment Reference" value={a.appointmentRef} />
        <Row label="Patient Name" value={a.patient.name} />
        {patientId && <Row label={patientId.label} value={patientId.value} />}
        <Row label="Doctor Name" value={a.doctor.name} />
        <Row label="Hospital Name" value={hospitalName(a.hospital.city)} />
        <Row label="Consultation Type" value={consultationTypeText(a.consultationType)} />
        <Row label="Consultation Mode" value={consultationModeText(a.mode)} />
        <Row label="Appointment Date" value={formatDate(a.date)} />
        <Row label="Appointment Time" value={formatTime(a.time)} />
        <Row label="Appointment Status" value={appointmentStatusBadge(a.status)} last />
      </Rows>
      <div className="-mx-4 -mb-3 mt-2 flex flex-col items-stretch gap-3 border-t border-pneutral-200 px-4 pt-3 lg:mx-0 lg:mb-0 lg:mt-0 lg:flex-row lg:flex-wrap lg:items-center lg:px-0 lg:pt-6">
        {open ? (
          <>
            <Button shape="responsive" onClick={() => router.push("/manage-appointment/reschedule")} className="lg:w-auto">
              Reschedule Appointment
            </Button>
            <Button variant="outlined" shape="responsive" onClick={() => router.push("/manage-appointment/cancel")} className="lg:w-auto">
              Cancel Appointment
            </Button>
            <Button variant="text" tone="secondary" shape="responsive" onClick={() => router.push("/manage-appointment")} className="lg:w-auto">
              Back
            </Button>
          </>
        ) : (
          <Button variant="outlined" size="lg" shape="responsive" onClick={() => router.push("/manage-appointment")} className="lg:w-[108px]">
            Back
          </Button>
        )}
      </div>
    </ManagePage>
  );
}
