"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { AppointmentView } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { ManagePage, PinnedAction, Row, Rows } from "./manage-page";

/**
 * "Rescheduling Not Available" (Figma G-02.03, desktop 170:59243) and "Cancellation Not Available"
 * (G-03.03, 170:62654): the backend said the action can't be done online — a red notice with its
 * reason, the helpline hint, the four identifying rows and Back (pinned to the bottom of the screen
 * on mobile, 170:59581 / 170:62992). `title` and `reason` are the ones the backend sent.
 */
export function NotAvailable({
  action,
  title,
  reason,
  appointment,
}: {
  action: "reschedule" | "cancel";
  title?: string | null;
  reason?: string | null;
  appointment: AppointmentView;
}) {
  const router = useRouter();
  const heading = title ?? (action === "reschedule" ? "Rescheduling Not Available" : "Cancellation Not Available");
  const notice =
    reason ?? `This appointment cannot be ${action === "reschedule" ? "rescheduled" : "cancelled"} online.`;
  return (
    <ManagePage as="div" step={3} title={heading} crumb={heading} label={heading} actionBar="single">
      <p role="alert" className="rounded-sm bg-warning-50 px-4 py-4 font-heading text-typo-md text-warning-600">
        {notice}
      </p>
      <p className="font-paragraph text-typo-lg text-pneutral-900">Please contact the hospital for assistance.</p>
      <Rows>
        <Row label="Appointment Reference" value={appointment.appointmentRef} />
        <Row label="Doctor Name" value={appointment.doctor.name} />
        <Row label="Appointment Date" value={formatDate(appointment.date)} />
        <Row label="Appointment Time" value={formatTime(appointment.time)} last />
      </Rows>
      <PinnedAction>
        <Button variant="outlined" size="lg" shape="responsive" onClick={() => router.push("/manage-appointment/details")} className="w-full lg:w-[108px]">
          Back
        </Button>
      </PinnedAction>
    </ManagePage>
  );
}
