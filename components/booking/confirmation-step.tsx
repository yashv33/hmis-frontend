"use client";

import { useRouter } from "next/navigation";
import { useId, type ReactNode } from "react";
import { BookingHelpCard } from "@/components/layout/booking-help-card";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { consultationModeText, consultationTypeText } from "@/lib/api/labels";
import type { BookingConfirmationDto } from "@/lib/api/types";
import { useStepGuard } from "@/lib/booking/use-step-guard";
import { openAppointment } from "@/lib/manage/store";
import { hospitalName } from "@/lib/find-doctor/doctors";
import { SuccessHeader } from "./success-header";
import { BookingLayout, BookingSkeleton } from "./booking-layout";

const TITLE = "Appointment Booked Successfully";

/**
 * Appointment confirmation — Figma G-01.08 "Appointment Booked Successfully" (desktop 162:48106,
 * mobile 162:48107; Paid 162:50585, Payment Due 162:51206). A booking is only ever confirmed here:
 * the guard sends anyone without a confirmed booking back to the first incomplete step. Everything
 * shown is what the backend booked (`POST /appointments`). Nothing is paid online, so the payment
 * status is always "Payment Due" (the fee is paid at the hospital).
 */
export function ConfirmationStep() {
  const guard = useStepGuard("confirmation");
  if (!guard || !guard.draft.confirmation) return <BookingSkeleton step={4} title={TITLE} />;
  return <Confirmation confirmation={guard.draft.confirmation} />;
}

function Row({ label, value, last = false }: { label: string; value: ReactNode; last?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-4 border-t border-pneutral-200 py-3 font-heading text-typo-md font-medium",
        last && "border-b",
      )}
    >
      <dt className="w-[160px] shrink-0 text-pneutral-700 lg:w-[200px]">{label}</dt>
      <dd className="flex min-w-0 flex-1 justify-end text-right text-pneutral-900">{value}</dd>
    </div>
  );
}

/** Figma "Before Your Visit Card" (161:47997): three tips with 20px icons. */
function BeforeYourVisit({ time, className }: { time: string | null; className?: string }) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex flex-col gap-3 rounded-lg border border-pneutral-200 bg-white p-6", className)}
    >
      <h2 id={headingId} className="font-heading text-h6 font-semibold text-pneutral-900">
        Before your visit
      </h2>
      <ul className="flex flex-col gap-3 font-paragraph text-typo-md text-pneutral-900">
        {(
          [
            ["clock-outline", `Arrive 15 minutes before ${time ? formatTime(time) : "your appointment"}.`],
            ["briefcase-outline-md", "Bring a photo ID and any previous reports."],
            ["arrow-path-outline", "To reschedule or cancel, use Manage Appointment."],
          ] as const
        ).map(([icon, text]) => (
          <li key={text} className="flex items-start gap-3">
            <Icon name={icon} />
            <span className="min-w-0 flex-1">{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Confirmation({ confirmation }: { confirmation: BookingConfirmationDto }) {
  const router = useRouter();
  const { appointment } = confirmation;
  const notification = confirmation.notification;

  // The confirmed draft stays in the session (the guard keeps this page the only reachable step);
  // the next "View Availability" starts a fresh booking over it.
  const leave = (href: string) => router.push(href);

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Find a Doctor", href: "/find-doctor" },
          { label: "Appointment Confirmation" },
        ]}
      />
      <SuccessHeader
        title={TITLE}
        description={
          notification?.sent
            ? `We've sent the appointment details to ${notification.to ?? appointment.bookingContact.maskedMobile ?? "your mobile"}.`
            : "Your appointment is confirmed. Keep the reference below to view or manage it."
        }
      />

      <BookingLayout
        actionBar={false}
        rail={
          <>
            <BeforeYourVisit time={appointment.time} />
            <BookingHelpCard />
          </>
        }
      >
        <div className="flex flex-col gap-6 px-4 py-6 lg:rounded-lg lg:border lg:border-pneutral-200 lg:bg-white lg:p-8">
          <h2 className="font-heading text-h6 font-semibold text-pneutral-900">Appointment Confirmation</h2>
          <dl>
            <Row label="Appointment Reference" value={appointment.appointmentRef} />
            <Row label="Appointment Status" value={<StatusBadge tone="success">Confirmed</StatusBadge>} />
            <Row label="Patient Name" value={appointment.patient.name} />
            {confirmation.tempRegistrationId ? (
              <Row label="Provisional Registration ID" value={confirmation.tempRegistrationId} />
            ) : (
              <Row label="UHID" value={appointment.patient.uhid ?? ""} />
            )}
            <Row label="Doctor Name" value={appointment.doctor.name} />
            <Row label="Hospital Name" value={hospitalName(appointment.hospital.city)} />
            <Row label="Consultation Type" value={consultationTypeText(appointment.consultationType)} />
            <Row label="Consultation Mode" value={consultationModeText(appointment.mode)} />
            <Row label="Appointment Date" value={formatDate(appointment.date)} />
            <Row label="Appointment Time" value={formatTime(appointment.time)} />
            <Row label="Payment Status" value={<StatusBadge tone="warning">Payment Due</StatusBadge>} />
            <Row label="Hospital Location" value={confirmation.hospitalLocation.address} last />
          </dl>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              shape="pill"
              onClick={() => {
                // Booked just now by this browser: the details open without another OTP.
                openAppointment(appointment.appointmentRef);
                leave("/manage-appointment/details");
              }}
              className="w-[177px]"
            >
              View Appointment
            </Button>
            <Button variant="outlined" shape="pill" onClick={() => leave("/manage-appointment")} className="w-[199px]">
              Manage Appointment
            </Button>
            <Button variant="text" shape="pill" onClick={() => leave("/")} className="w-[136px]">
              Return Home
            </Button>
          </div>
          <BeforeYourVisit time={appointment.time} className="lg:hidden" />
        </div>
      </BookingLayout>
    </>
  );
}
