"use client";

import type { ReactNode } from "react";
import { BookingHelpCard } from "@/components/layout/booking-help-card";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { BookingHeader, MANAGE_STEP_LABELS, type BookingStepNumber } from "@/components/booking/booking-header";
import { BookingLayout, bookingCard } from "@/components/booking/booking-layout";
import { StepError } from "@/components/booking/form-parts";
import { SuccessHeader } from "@/components/booking/success-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorMessage } from "@/lib/api/errors";
import type { AppointmentDisplayStatus } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import type { ManageLoad } from "@/lib/manage/use-manage-guard";

/**
 * Page frame of the manage-appointment flows (Figma G-02 / G-03): "Home › Manage Appointment ›
 * <page>" breadcrumb, the lavender header with the four manage steps (Find appointment, Verify
 * mobile, Manage appointment, Review and confirm), one 792px card and the Booking Help rail.
 */
export function ManagePage({
  step,
  title,
  description,
  crumb,
  actionBar = false,
  children,
  as = "form",
  onSubmit,
  label,
}: {
  step: BookingStepNumber;
  title: string;
  description?: string;
  crumb: string;
  /**
   * The fixed mobile bar the page ends in (Figma "Bottom Action Bar"): `true` for the 100px Back /
   * Continue bar, "stacked" when its buttons stack under 640px, "single" for the 81px bar of a
   * PinnedAction. The card then keeps 32px under its last section, as in the mobile frames.
   */
  actionBar?: boolean | "stacked" | "single";
  children: ReactNode;
  as?: "form" | "div";
  onSubmit?: (event: React.FormEvent) => void;
  label: string;
}) {
  const card = bookingCard({ gap: 6, mobileBottom: actionBar ? 8 : 6 });
  return (
    <>
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Manage Appointment", href: "/manage-appointment" },
          { label: crumb },
        ]}
      />
      <BookingHeader step={step} title={title} description={description} labels={MANAGE_STEP_LABELS} />
      <BookingLayout
        actionBar={actionBar === true ? "roomy" : actionBar === "stacked" ? "roomy-stacked" : actionBar}
        rail={<BookingHelpCard />}
      >
        {as === "form" ? (
          <form noValidate onSubmit={onSubmit} aria-label={label} className={card}>
            {children}
          </form>
        ) : (
          <div className={card}>{children}</div>
        )}
      </BookingLayout>
    </>
  );
}

/**
 * What a manage page shows before it has its appointment: the header with the manage steps (the
 * booking skeleton would flash the booking steps) over an empty page.
 */
export function ManageSkeleton({ step, title }: { step: BookingStepNumber; title: string }) {
  return (
    <>
      <BookingHeader step={step} title={title} labels={MANAGE_STEP_LABELS} />
      <div aria-busy="true" className="min-h-[60vh]" />
    </>
  );
}

/**
 * The page while `useManageLoad` has nothing to draw yet: the skeleton, or — when the request failed —
 * the error with a way to try again.
 */
export function ManageWaiting({
  step,
  title,
  view,
  failedTitle = "We couldn't load your appointment",
}: {
  step: BookingStepNumber;
  title: string;
  view: Exclude<ManageLoad<unknown>, { status: "ready" }>;
  failedTitle?: string;
}) {
  if (view.status !== "failed") return <ManageSkeleton step={step} title={title} />;
  return (
    <>
      <BookingHeader step={step} title={title} labels={MANAGE_STEP_LABELS} />
      <StepError
        title={failedTitle}
        onRetry={view.retry}
        className="mx-auto w-full max-w-page px-4 py-6 lg:px-6 xl:px-0"
      >
        {errorMessage(view.error, "Something went wrong while contacting TiaMeds. Please try again.")}
      </StepError>
    </>
  );
}

/**
 * A page's single action (Find Appointment, Back). Desktop: at the end of the card, under a
 * divider unless `divider={false}`. Mobile: pinned to the bottom of the screen in Figma's 81px
 * "Bottom Action Bar" — pass the button full width; the page passes `actionBar="single"` to
 * ManagePage so its content stays clear of the bar.
 */
export function PinnedAction({ children, divider = true }: { children: ReactNode; divider?: boolean }) {
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 flex border-t border-pneutral-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]",
        "lg:static lg:z-auto lg:bg-transparent lg:px-0 lg:pb-0",
        divider ? "lg:pt-6" : "lg:border-t-0 lg:pt-0",
      )}
    >
      {children}
    </div>
  );
}

/** Success pages (rescheduled / cancelled): the green band, then the details card and help rail. */
export function ManageSuccessPage({
  title,
  description,
  crumb,
  children,
}: {
  title: string;
  description: string;
  crumb: string;
  children: ReactNode;
}) {
  return (
    <>
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Manage Appointment", href: "/manage-appointment" },
          { label: crumb },
        ]}
      />
      <SuccessHeader title={title} description={description} />
      <BookingLayout actionBar={false} rail={<BookingHelpCard />}>
        <div className="flex flex-col gap-6 px-4 py-6 lg:rounded-lg lg:border lg:border-pneutral-200 lg:bg-white lg:p-8">
          {children}
        </div>
      </BookingLayout>
    </>
  );
}

/** A ruled "label … value" row (Figma "Row - …": 14/20 Work Sans medium, 200px label column). */
export function Row({
  label,
  value,
  last = false,
}: {
  label: string;
  value: ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-4 border-t border-pneutral-200 py-3 font-heading text-typo-md font-medium",
        last && "border-b",
      )}
    >
      <dt className="w-[140px] shrink-0 text-pneutral-700 lg:w-[200px]">{label}</dt>
      <dd className="flex min-w-0 flex-1 justify-end text-right text-pneutral-900">{value}</dd>
    </div>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  return <dl>{children}</dl>;
}

/**
 * The status badge. Figma draws "Confirmed" (also for an appointment that was moved: it simply shows
 * its new slot) and "Cancelled", so the backend's RESCHEDULED reads as Confirmed; a visit that is
 * over (COMPLETED) has no frame and reads "Completed".
 */
export const appointmentStatusBadge = (status: AppointmentDisplayStatus) =>
  status === "CANCELLED" ? (
    <StatusBadge tone="danger">Cancelled</StatusBadge>
  ) : status === "COMPLETED" ? (
    <StatusBadge tone="success">Completed</StatusBadge>
  ) : (
    <StatusBadge tone="success">Confirmed</StatusBadge>
  );
