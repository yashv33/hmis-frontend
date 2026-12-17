"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { consultationTypeText } from "@/lib/api/labels";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { hospitalName } from "@/lib/find-doctor/doctors";
import { useRedirect } from "@/lib/hooks/use-redirect";
import {
  cancellationReasonText,
  cancelledOn,
  knownAppointment,
  loadAppointment,
} from "@/lib/manage/appointment";
import { cancelStore } from "@/lib/manage/drafts";
import { useManageLoad } from "@/lib/manage/use-manage-guard";
import { ManageSkeleton, ManageSuccessPage, ManageWaiting, Row, Rows, appointmentStatusBadge } from "./manage-page";

const TITLE = "Appointment Cancelled Successfully";

/**
 * Figma G-03.07 "Appointment Cancelled Successfully" (desktop 170:65923, mobile 170:66300): the
 * cancelled appointment with the reason and the date, plus View Appointment (the cancelled
 * details) and Return Home. Only reachable once an appointment has been cancelled. The reason has
 * been used, so the draft is cleared here.
 */
export function CancelSuccessStep() {
  const view = useManageLoad("appointment", loadAppointment, knownAppointment);
  const router = useRouter();
  const cancelled = view.status === "ready" && view.data.status === "CANCELLED" && view.data.cancellation !== null;
  useRedirect(view.status === "ready" && !cancelled, "/manage-appointment/details");
  useEffect(() => {
    if (cancelled) cancelStore.clear();
  }, [cancelled]);
  if (view.status !== "ready") return <ManageWaiting step={4} title={TITLE} view={view} />;
  const a = view.data;
  const cancellation = a.cancellation;
  if (a.status !== "CANCELLED" || !cancellation) return <ManageSkeleton step={4} title={TITLE} />;
  return (
    <ManageSuccessPage
      title={TITLE}
      description="Your appointment has been cancelled."
      crumb="Appointment Cancelled Successfully"
    >
      <Rows>
        <Row label="Appointment Reference" value={a.appointmentRef} />
        <Row label="Patient Name" value={a.patient.name} />
        <Row label="Doctor Name" value={a.doctor.name} />
        <Row label="Hospital Name" value={hospitalName(a.hospital.city)} />
        <Row label="Consultation Type" value={consultationTypeText(a.consultationType)} />
        <Row label="Appointment Date" value={formatDate(a.date)} />
        <Row label="Appointment Time" value={formatTime(a.time)} />
        <Row label="Appointment Status" value={appointmentStatusBadge(a.status)} />
        <Row label="Cancellation Date" value={formatDate(cancelledOn(cancellation))} />
        <Row label="Cancellation Reason" value={cancellationReasonText(cancellation)} last />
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
