"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { AppointmentView } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { ManagePage, PinnedAction, Row, Rows, appointmentStatusBadge } from "./manage-page";

/**
 * "Rescheduling Not Completed" — Figma G-02.06 Rescheduling Failed (desktop 172:70426, mobile
 * 172:70775): the original appointment is unchanged. `reason` is the backend's sentence for why the
 * move was refused; without one the new time is simply no longer available (`SLOT_UNAVAILABLE`).
 */
export function RescheduleFailed({ appointment, reason }: { appointment: AppointmentView; reason: string | null }) {
  const router = useRouter();
  return (
    <ManagePage as="div" step={4} title="Rescheduling Not Completed" crumb="Rescheduling Not Completed" label="Rescheduling not completed" actionBar="single">
      <p role="alert" className="rounded-sm bg-warning-50 px-4 py-4 font-heading text-typo-md text-warning-600">
        {reason ?? "We could not reschedule your appointment because the new time is no longer available."} Your
        original appointment is unchanged.
      </p>
      <Rows>
        <Row label="Appointment Reference" value={appointment.appointmentRef} />
        <Row label="Appointment Date" value={formatDate(appointment.date)} />
        <Row label="Appointment Time" value={formatTime(appointment.time)} />
        <Row label="Appointment Status" value={appointmentStatusBadge(appointment.status)} last />
      </Rows>
      <p className="font-paragraph text-typo-lg text-pneutral-900">Please contact the hospital for assistance.</p>
      <PinnedAction>
        <Button variant="outlined" size="lg" shape="responsive" onClick={() => router.push("/manage-appointment/details")} className="w-full lg:w-[108px]">
          Back
        </Button>
      </PinnedAction>
    </ManagePage>
  );
}
