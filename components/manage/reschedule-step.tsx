"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { CalendarDialog } from "@/components/booking/calendar-dialog";
import { DateStrip } from "@/components/booking/date-strip";
import { FieldHeading, FormActions, StepError } from "@/components/booking/form-parts";
import { TimeSlotPicker } from "@/components/booking/time-slot-picker";
import { Button } from "@/components/ui/button";
import { fetchRescheduleOptions, previewReschedule } from "@/lib/api/appointments";
import { CODE } from "@/lib/api/codes";
import { errorMessage, hasCode } from "@/lib/api/errors";
import { consultationModeText, consultationTypeText } from "@/lib/api/labels";
import type { AppointmentView, RescheduleDayDto, RescheduleOptionsDto } from "@/lib/api/types";
import {
  dateStrip,
  groupsFromSlots,
  hasFreeSlot,
  lastBookableDate,
  type SlotGroup,
} from "@/lib/booking/availability";
import {
  addDays,
  formatDate,
  formatMonthYear,
  formatTime,
  formatWeekdayDate,
  now,
  parseISODate,
  sameMonth,
  toISODate,
  todayISO,
} from "@/lib/booking/dates";
import { useAvailabilityCounts } from "@/lib/booking/use-availability";
import { hospitalName } from "@/lib/find-doctor/doctors";
import { loadRescheduleOptions } from "@/lib/manage/appointment";
import { rescheduleStore } from "@/lib/manage/drafts";
import { refreshManage, type ManageSession } from "@/lib/manage/store";
import { useLeaveIfAccessLost, useManageLoad, useManageRequest } from "@/lib/manage/use-manage-guard";
import { ManagePage, ManageWaiting, Row, Rows } from "./manage-page";
import { NotAvailable } from "./not-available";

const TITLE = "Reschedule Appointment";
const SLOT_GONE = "This time slot is no longer available. Please choose another slot.";
const NOTICE = "rounded-sm bg-warning-50 px-4 py-4 font-heading text-typo-md text-warning-600";

/** "November 2026", or "November – December 2026" when the strip crosses a month. */
function stripMonths(first: string, last: string) {
  const a = parseISODate(first);
  const b = parseISODate(last);
  if (sameMonth(a, b)) return formatMonthYear(a);
  return a.getFullYear() === b.getFullYear()
    ? `${formatMonthYear(a).split(" ")[0]} – ${formatMonthYear(b)}`
    : `${formatMonthYear(a)} – ${formatMonthYear(b)}`;
}

/**
 * Free-slot counts by date: the booking window's (`wide`, when it has loaded) with the reschedule
 * endpoint's own week laid over it, which knows which days are outside the follow-up / referral
 * period (`outsideEligibility`); nothing after `eligibleUntil` can be chosen.
 */
function mergeCounts(wide: Record<string, number> | null, days: RescheduleDayDto[], eligibleUntil: string | null) {
  const counts: Record<string, number> = { ...wide };
  for (const day of days) counts[day.date] = day.outsideEligibility ? 0 : day.slotCount;
  if (eligibleUntil) {
    for (const iso of Object.keys(counts)) if (iso > eligibleUntil) counts[iso] = 0;
  }
  return counts;
}

/** The first day (today on) with a free slot: the default selection. */
const firstOpenDay = (counts: Record<string, number>, from: string) =>
  Object.keys(counts)
    .sort()
    .find((iso) => iso >= from && counts[iso] > 0) ?? null;

/** Figma lists only the free slots (and only the groups that have any); the appointment's own slot isn't a new one. */
function freeGroups(groups: SlotGroup[], appointment: AppointmentView, date: string): SlotGroup[] {
  return groups
    .map((group) => ({
      ...group,
      slots: group.slots.filter(
        (slot) => slot.available && !(date === appointment.date && slot.time === appointment.time),
      ),
    }))
    .filter((group) => group.slots.length > 0);
}

/** Same box sizes as the date chips / time slots while they load. */
function PickerSkeleton({ kind }: { kind: "dates" | "slots" }) {
  return (
    <div aria-hidden="true" className="flex animate-pulse flex-wrap gap-3 motion-reduce:animate-none">
      {Array.from({ length: kind === "dates" ? 7 : 6 }, (_, i) => (
        <div
          key={i}
          className={kind === "dates" ? "h-[110px] w-24 rounded-sm bg-pneutral-100" : "h-[50px] w-[104px] rounded-xsm bg-pneutral-100"}
        />
      ))}
    </div>
  );
}

/**
 * Manage step 3 of 4 — Figma G-02.04 "Reschedule Appointment" (desktop 170:59668, mobile 170:60086;
 * Date Not Eligible 170:60254 / 170:60661). The current appointment, then a new date (the seven-day
 * strip or the calendar) and time. The backend decides whether the appointment can be moved at all
 * (`GET …/reschedule/options`: otherwise "Rescheduling Not Available" with its reason), which days
 * are inside a follow-up or referral's validity period, and which slots are free.
 */
export function RescheduleStep() {
  const view = useManageLoad("reschedule", loadRescheduleOptions);
  if (view.status !== "ready") {
    return <ManageWaiting step={3} title={TITLE} view={view} failedTitle="We couldn't load the available dates" />;
  }
  const options = view.data;
  if (!options.allowed) {
    return (
      <NotAvailable action="reschedule" title={options.title} reason={options.reason} appointment={options.appointment} />
    );
  }
  return <RescheduleForm options={options} session={view.session} />;
}

function RescheduleForm({ options, session }: { options: RescheduleOptionsDto; session: ManageSession }) {
  const router = useRouter();
  const ids = useId();
  const leaveIfAccessLost = useLeaveIfAccessLost();
  const draft = rescheduleStore.useStore();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState("");

  const { appointment, eligibleUntil } = options;
  const reference = appointment.appointmentRef;
  const today = todayISO();
  // Restore the choice when coming back from the review step.
  const stored = draft.reference === reference ? draft : { date: null, time: null };

  // The booking window feeds the calendar and the strip past the first week; the reschedule
  // endpoint's own week (and its eligibility verdicts) wins where they overlap.
  const wide = useAvailabilityCounts({
    doctorId: appointment.doctor.id,
    hospitalId: appointment.hospital.id,
    mode: appointment.mode,
  });
  const counts = mergeCounts(wide.counts, options.availability, eligibleUntil);
  const chosen = stored.date && stored.date >= today ? stored.date : null;
  const firstOpen = firstOpenDay(counts, today);
  // With nothing open in the first week the default day waits for the booking window to load.
  const settling = !chosen && firstOpen === null && wide.counts === null && !wide.failed;
  const date = chosen ?? firstOpen ?? today;
  const stripStart = date > toISODate(addDays(now(), 6)) ? date : today;
  const chips = dateStrip(counts, stripStart);
  const chipsReady = stripStart === today || wide.counts !== null || wide.failed;

  // The chosen day's slots, from the same endpoint: it returns none for a day past the eligibility period.
  const day = useManageRequest(settling ? null : session, `reschedule-day|${date}`, (ref, signal) =>
    fetchRescheduleOptions(ref, date, signal),
  );
  const groups = freeGroups(groupsFromSlots(day.data?.slots ?? null), appointment, date);
  const outside = day.data !== null && day.data.slots === null;
  const time = hasFreeSlot(groups, stored.time) ? stored.time : null;

  const lastOptionDay = options.availability[options.availability.length - 1]?.date ?? today;
  const windowEnd = wide.counts ? lastBookableDate() : lastOptionDay;
  const maxDate = eligibleUntil && eligibleUntil < windowEnd ? eligibleUntil : windowEnd;

  const choose = (patch: { date?: string; time?: string | null }) => {
    setProblem("");
    rescheduleStore.write({
      reference,
      date: patch.date ?? date,
      time: patch.time === undefined ? stored.time : patch.time,
    });
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!time || checking) return;
    setChecking(true);
    setProblem("");
    try {
      const preview = await previewReschedule(reference, { date, time });
      if (!preview.slotAvailable || !preview.eligible) {
        // Someone took it first: show what is left.
        setProblem(preview.message ?? SLOT_GONE);
        choose({ time: null });
        day.retry();
        return;
      }
      router.push("/manage-appointment/reschedule/review");
    } catch (failure) {
      if (leaveIfAccessLost(failure)) return;
      if (hasCode(failure, CODE.rescheduleNotAllowed)) {
        // It can't be moved any more: read the options again, which explains why.
        refreshManage();
        return;
      }
      setProblem(errorMessage(failure, "We couldn't check this time. Please try again."));
      if (hasCode(failure, CODE.outsideEligibilityPeriod, CODE.sameSlot)) choose({ time: null });
    } finally {
      setChecking(false);
    }
  };

  const modeText = consultationModeText(appointment.mode);
  const period = appointment.consultationType === "REFERRAL" ? "referral validity period" : "follow-up period";

  return (
    <>
      <ManagePage
        step={3}
        title={TITLE}
        description="Choose a new date and time. Your current appointment stays unchanged until you confirm."
        crumb="Reschedule Appointment"
        label="Reschedule appointment"
        actionBar
        onSubmit={onSubmit}
      >
        <section aria-labelledby={`${ids}-current`} className="flex flex-col gap-2">
          <h2 id={`${ids}-current`} className="font-heading text-h6 font-semibold text-pneutral-900">
            Current Appointment
          </h2>
          <Rows>
            <Row label="Doctor Name" value={appointment.doctor.name} />
            <Row label="Hospital Name" value={hospitalName(appointment.hospital.city)} />
            <Row label="Consultation Type" value={consultationTypeText(appointment.consultationType)} />
            <Row label="Consultation Mode" value={modeText} />
            <Row label="Current Appointment Date" value={formatDate(appointment.date)} />
            <Row label="Current Appointment Time" value={formatTime(appointment.time)} last />
          </Rows>
        </section>

        <section aria-labelledby={`${ids}-new`} className="flex flex-col gap-4">
          <h2 id={`${ids}-new`} className="font-heading text-h6 font-semibold text-pneutral-900">
            Select New Appointment Slot
          </h2>
          <div className="flex flex-col gap-3">
            <FieldHeading
              as="h3"
              id={`${ids}-date`}
              title="New Appointment Date"
              help={stripMonths(chips[0].date, chips[chips.length - 1].date)}
              helpId={`${ids}-date-help`}
              action={
                <Button
                  variant="text"
                  size="sm"
                  shape="rounded"
                  icon="calendar-outline-sm"
                  aria-haspopup="dialog"
                  onClick={() => setCalendarOpen(true)}
                  className="w-[110px] lg:w-[145px]"
                >
                  <span className="lg:hidden">Calendar</span>
                  <span className="hidden lg:inline">View calendar</span>
                </Button>
              }
            />
            {chipsReady ? (
              <DateStrip
                chips={chips}
                value={date}
                onChange={(iso) => choose({ date: iso, time: null })}
                labelledBy={`${ids}-date`}
                describedBy={`${ids}-date-help`}
              />
            ) : (
              <PickerSkeleton kind="dates" />
            )}
          </div>
          {outside ? (
            <p role="alert" className={NOTICE}>
              {formatDate(date)} is outside the {period} for this appointment. Please select another eligible
              date.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <FieldHeading
                as="h3"
                id={`${ids}-time`}
                title="Available Time Slots"
                help={`${formatWeekdayDate(date)} · ${modeText}`}
                helpId={`${ids}-time-help`}
              />
              {day.failed && !day.lost ? (
                <StepError title="We couldn't load the time slots" onRetry={day.retry}>
                  {errorMessage(day.error, "Something went wrong while contacting TiaMeds. Please try again.")}
                </StepError>
              ) : day.data === null ? (
                <PickerSkeleton kind="slots" />
              ) : groups.length === 0 ? (
                <p role="status" className="font-paragraph text-typo-md text-pneutral-700">
                  {appointment.doctor.name} has no appointments on this day. Choose another date.
                </p>
              ) : (
                <TimeSlotPicker
                  groups={groups}
                  value={time}
                  onChange={(value) => choose({ time: value })}
                  labelledBy={`${ids}-time`}
                  describedBy={`${ids}-time-help`}
                />
              )}
            </div>
          )}
        </section>

        {problem && (
          <p role="alert" className={NOTICE}>
            {problem}
          </p>
        )}

        <FormActions
          bar="roomy"
          onBack={() => router.push("/manage-appointment/details")}
          loading={checking}
          continueDisabled={!time}
        />
      </ManagePage>

      {calendarOpen && (
        <CalendarDialog
          subtitle={`${appointment.doctor.name} · ${hospitalName(appointment.hospital.city)}`}
          isAvailable={(iso) => (counts[iso] ?? 0) > 0}
          maxDate={maxDate < today ? today : maxDate}
          value={date}
          onClose={() => setCalendarOpen(false)}
          onDone={(picked) => {
            setCalendarOpen(false);
            if (picked !== date) choose({ date: picked, time: null });
          }}
        />
      )}
    </>
  );
}
