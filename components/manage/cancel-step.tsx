"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { FormActions } from "@/components/booking/form-parts";
import { Listbox } from "@/components/ui/listbox";
import { Textarea } from "@/components/ui/textarea";
import type { CancelOptionsDto } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/booking/dates";
import { loadCancelOptions } from "@/lib/manage/appointment";
import { OTHER_REASON, cancelStore } from "@/lib/manage/drafts";
import { useManageLoad } from "@/lib/manage/use-manage-guard";
import { ManagePage, ManageWaiting, Row, Rows } from "./manage-page";
import { NotAvailable } from "./not-available";

const TITLE = "Cancel Appointment";

/**
 * Manage step 3 of 4 — Figma G-03.04 "Cancel Appointment" (desktop 170:63079, mobile 170:63443;
 * Reason List Open 170:63557, Other Reason 170:64055, No Reason Selected 177:72545). The
 * appointment's identifying rows, then "Why do you want to cancel this appointment?": a required
 * reason from the list the backend gives (`GET …/cancel/options`), plus free text when it is
 * "Other". Continue stays disabled until both are filled. When the backend says the appointment
 * can't be cancelled online, "Cancellation Not Available" shows its reason instead.
 */
export function CancelStep() {
  const view = useManageLoad("cancel", loadCancelOptions);
  if (view.status !== "ready") {
    return <ManageWaiting step={3} title={TITLE} view={view} failedTitle="We couldn't load the cancellation options" />;
  }
  const options = view.data;
  if (!options.allowed) {
    return <NotAvailable action="cancel" title={options.title} reason={options.reason} appointment={options.appointment} />;
  }
  return <CancelForm options={options} />;
}

function CancelForm({ options }: { options: CancelOptionsDto }) {
  const router = useRouter();
  const ids = useId();
  const draft = cancelStore.useStore();
  const [touched, setTouched] = useState(false);
  const { appointment, reasons, otherReasonMaxLength } = options;
  const reference = appointment.appointmentRef;
  const mine = draft.reference === reference ? draft : { reference, reason: "", label: "", other: "" };

  const otherMissing = mine.reason === OTHER_REASON && !mine.other.trim();
  const complete = Boolean(mine.reason) && !otherMissing;
  const set = (patch: Partial<typeof mine>) => cancelStore.write({ ...mine, reference, ...patch });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!complete) {
      setTouched(true);
      return;
    }
    router.push("/manage-appointment/cancel/review");
  };

  return (
    <ManagePage
      step={3}
      title={TITLE}
      crumb="Cancel Appointment"
      label="Cancel appointment"
      actionBar
      onSubmit={onSubmit}
    >
      <Rows>
        <Row label="Appointment Reference" value={reference} />
        <Row label="Doctor Name" value={appointment.doctor.name} />
        <Row label="Appointment Date" value={formatDate(appointment.date)} />
        <Row label="Appointment Time" value={formatTime(appointment.time)} last />
      </Rows>

      <section aria-labelledby={`${ids}-why`} className="flex flex-col gap-4">
        <h2 id={`${ids}-why`} className="font-heading text-h6 font-semibold text-pneutral-900">
          Why do you want to cancel this appointment?
        </h2>
        <Listbox
          id={`${ids}-reason`}
          label="Cancellation Reason"
          required
          placeholder="Select a reason"
          value={mine.label}
          options={reasons.map((reason) => reason.label)}
          error={touched && !mine.reason ? "Select a reason for cancelling." : undefined}
          onChange={(label) => {
            const picked = reasons.find((reason) => reason.label === label);
            if (picked) {
              set({
                reason: picked.code,
                label: picked.label,
                other: picked.code === OTHER_REASON ? mine.other : "",
              });
            }
          }}
        />
        {mine.reason === OTHER_REASON && (
          <Textarea
            id={`${ids}-other`}
            label="Other Reason"
            required
            maxLength={otherReasonMaxLength}
            placeholder="Tell us why you're cancelling"
            value={mine.other}
            error={touched && otherMissing ? "Tell us why you're cancelling." : undefined}
            onChange={(event) => set({ other: event.target.value })}
          />
        )}
      </section>

      <FormActions onBack={() => router.push("/manage-appointment/details")} continueDisabled={!complete} bar="roomy" />
    </ManagePage>
  );
}
