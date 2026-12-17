"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { consultationTypeText } from "@/lib/api/labels";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { hospitalName } from "@/lib/find-doctor/doctors";
import { useRedirect } from "@/lib/hooks/use-redirect";
import { knownAppointment, loadAppointment } from "@/lib/manage/appointment";
import { rescheduleStore } from "@/lib/manage/drafts";
import { useManageLoad } from "@/lib/manage/use-manage-guard";
import { ManageSkeleton, ManageSuccessPage, ManageWaiting, Row, Rows, appointmentStatusBadge } from "./manage-page";

const TITLE = "Appointment Rescheduled Successfully";

/**
 * Figma G-02.07 "Appointment Rescheduled Successfully" (desktop 170:62156, mobile 170:62530): the
 * confirmation of the move — previous and new slot, status — with View Appointment and Return
 * Home. Only reachable once an appointment has actually been moved (the backend keeps the slot it
 * moved from in `previous`). The chosen slot has done its job, so the draft is cleared here.
 */
export function RescheduleSuccessStep() {
  const view = useManageLoad("appointment", loadAppointment, knownAppointment);
  const router = useRouter();
  const moved = view.status === "ready" && Boolean(view.data.previous);
  useRedirect(view.status === "ready" && !moved, "/manage-appointment/details");
  useEffect(() => {
    if (moved) rescheduleStore.clear();
  }, [moved]);
  if (view.status !== "ready") return <ManageWaiting step={4} title={TITLE} view={view} />;
  const a = view.data;
  const previous = a.previous;
  if (!previous) return <ManageSkeleton step={4} title={TITLE} />;
  return (
    <ManageSuccessPage
      title={TITLE}
      description="Your appointment has been rescheduled."
      crumb="Appointment Rescheduled Successfully"
    >
      <Rows>
        <Row label="Appointment Reference" value={a.appointmentRef} />
        <Row label="Patient Name" value={a.patient.name} />
        <Row label="Doctor Name" value={a.doctor.name} />
        <Row label="Hospital Name" value={hospitalName(a.hospital.city)} />
        <Row label="Consultation Type" value={consultationTypeText(a.consultationType)} />
        <Row label="Previous Appointment Date" value={formatDate(previous.date)} />
        <Row label="Previous Appointment Time" value={formatTime(previous.time)} />
        <Row label="New Appointment Date" value={formatDate(a.date)} />
        <Row label="New Appointment Time" value={formatTime(a.time)} />
        <Row label="Appointment Status" value={appointmentStatusBadge(a.status)} last />
      </Rows>
      <div className="-mx-4 -mb-6 mt-2 flex h-[100px] items-center gap-3 border-t border-pneutral-200 px-4 lg:mx-0 lg:mb-0 lg:mt-0 lg:h-auto lg:flex-wrap lg:px-0 lg:pt-6">
        <Button shape="responsive" onClick={() => router.push("/manage-appointment/details")} className="w-[177px] lg:w-auto">
          View Appointment
        </Button>
        <Button variant="text" shape="responsive" onClick={() => router.push("/")} className="flex-1 lg:flex-none">
          Return Home
        </Button>
      </div>
    </ManageSuccessPage>
  );
}
