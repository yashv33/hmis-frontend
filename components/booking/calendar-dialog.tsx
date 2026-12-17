"use client";

import { useId, useState } from "react";
import { Dialog } from "@/components/app/dialog";
import { CONTROL_SHADOW, FILLED_CONTROL_SHADOW, Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/cn";
import { lastBookableDate } from "@/lib/booking/availability";
import { now, parseISODate, todayISO } from "@/lib/booking/dates";

const FOOTER_BUTTON =
  "flex h-8 items-center justify-center rounded-xsm p-2 font-paragraph text-typo-md font-medium outline-none transition-colors duration-150 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-700";

/**
 * "Choose an appointment date" — Figma G-01.02 Calendar overlays: a 332px centred dialog on desktop
 * (118:10273) and a bottom sheet on mobile (118:10510). Picking a day only marks it; "Done" applies
 * it, "Cancel", Esc or the scrim leave the date as it was.
 *
 * Which days are open comes from the caller (`isAvailable`, usually the free-slot counts of the
 * booking window); `subtitle` is the desktop-only "Dr. … · TiaMeds Hospital – …" line.
 */
export function CalendarDialog({
  subtitle,
  value,
  isAvailable,
  maxDate,
  onDone,
  onClose,
}: {
  subtitle?: string;
  value: string | null;
  isAvailable: (iso: string) => boolean;
  /** Last day the calendar can show; defaults to the end of the booking window. */
  maxDate?: string;
  onDone: (date: string) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const [picked, setPicked] = useState(value);
  const today = todayISO();

  return (
    <Dialog onClose={onClose} labelledBy={titleId} describedBy={descriptionId} size="compact" placement="center">
      <div className="flex w-full flex-col gap-1">
        <h2 id={titleId} className="font-heading text-h6 font-semibold text-pneutral-900">
          Choose an appointment date
        </h2>
        <p id={descriptionId} className="font-heading text-typo-sm text-pneutral-700">
          {subtitle && <span className="hidden lg:inline">{subtitle}. </span>}
          Greyed-out dates have no slots.
        </p>
      </div>
      <Calendar
        className="lg:self-center"
        initialMonth={parseISODate(picked ?? today)}
        minMonth={now()}
        maxMonth={parseISODate(maxDate ?? lastBookableDate())}
        today={today}
        selected={picked}
        isAvailable={isAvailable}
        onSelect={setPicked}
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className={cn(FOOTER_BUTTON, CONTROL_SHADOW, "border border-pneutral-200 bg-white text-pneutral-900 hover:bg-pneutral-50")}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!picked}
              onClick={() => picked && onDone(picked)}
              className={cn(FOOTER_BUTTON, FILLED_CONTROL_SHADOW, "bg-primary-900 text-white hover:bg-primary-800 disabled:opacity-50")}
            >
              Done
            </button>
          </>
        }
      />
    </Dialog>
  );
}
