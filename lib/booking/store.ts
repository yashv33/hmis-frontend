"use client";

import type {
  BookingConfirmationDto,
  BookingPayload,
  ConsultationMode as ApiMode,
  ConsultationType as ApiType,
  EligibilityDto,
  GuestPatientPayload,
} from "@/lib/api/types";
import type { Doctor, Hospital } from "@/lib/find-doctor/types";
import { createSessionStore } from "@/lib/session/create-store";

export type ConsultationType = "new" | "follow-up" | "referral";
export type ConsultationMode = "in-person" | "video";
export type BookingFor = "self" | "someone-else";

export const CONSULTATION_TYPES: { value: ConsultationType; title: string; description: string }[] = [
  { value: "new", title: "New Consultation", description: "First visit for this concern" },
  {
    value: "follow-up",
    title: "Follow-up Consultation",
    description: "Seeing this doctor again for the same concern",
  },
  { value: "referral", title: "Referral Consultation", description: "Referred by another doctor" },
];

export const CONSULTATION_MODES: { value: ConsultationMode; title: string; description: string }[] = [
  { value: "in-person", title: "In-person", description: "Visit the doctor at the hospital" },
  { value: "video", title: "Video Consultation", description: "Consult online from wherever you are" },
];

/** The screen's values ↔ the backend's enums. */
export const toApiType = (type: ConsultationType): ApiType =>
  ({ new: "NEW", "follow-up": "FOLLOW_UP", referral: "REFERRAL" })[type] as ApiType;
export const toApiMode = (mode: ConsultationMode): ApiMode => (mode === "video" ? "VIDEO" : "IN_PERSON");

/** Only "Mother" and "Other" are drawn; the rest of the list is the backend's relationship list. */
export const RELATIONSHIPS = [
  "Mother",
  "Father",
  "Spouse",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Grandparent",
  "Other",
] as const;

export const bookingForLabel = (draft: BookingDraft) =>
  draft.bookingFor === "self" ? "Myself" : "Someone Else";

export const consultationTypeLabel = (type: ConsultationType) =>
  CONSULTATION_TYPES.find((option) => option.value === type)!.title;
export const consultationModeLabel = (mode: ConsultationMode) =>
  mode === "in-person" ? "In-person" : "Video";

/** The OTP proof for the booking contact's mobile lapses this long after it was issued (backend: 15 min). */
export const OTP_PROOF_MS = 15 * 60 * 1000;

/** The patient as verified on the Patient details step. */
export type PatientRecord = {
  status: "existing" | "new";
  name: string;
  /** The UHID of an existing patient; a new patient gets a temporary ID when the booking is made. */
  uhid: string | null;
  age: number | null;
  /** "Male" / "Female" / "Other". */
  gender: string;
  /** Booking contact mobile, 10 digits, verified by OTP. */
  mobile: string;
  /** New patients: what was typed (kept so Back and Forward restore the form). */
  dob?: string;
  guardian?: string;
  contactName?: string;
  email?: string;
  /** Sent to the backend as `guestPatient`; carries the mobile's OTP verification token. */
  guest: GuestPatientPayload;
  /** When the mobile's OTP was verified (epoch ms): the proof in `guest` lapses after `OTP_PROOF_MS`. */
  verifiedAt: number;
};

/** The follow-up / referral check that passed (what the Verify step shows again on Back). */
export type VerifiedReference = {
  reference: string;
  result: EligibilityDto;
};

/**
 * One booking in progress, shared by every step and kept in sessionStorage so back/forward and
 * a refresh don't lose it (a new tab starts afresh).
 */
export type BookingDraft = {
  /** The doctor being booked (a snapshot taken when the booking started). */
  doctor: Doctor | null;
  /** Backend id of the hospital ("bengaluru") and its city ("Bengaluru"). */
  hospitalId: string | null;
  hospital: Hospital | null;
  consultationType: ConsultationType;
  mode: ConsultationMode;
  /** ISO date and 24h time of the chosen slot. */
  date: string | null;
  time: string | null;
  bookingFor: BookingFor | null;
  /** "Someone Else" only: relationship to the patient, and the free-text one for "Other". */
  relationship: string;
  otherRelationship: string;
  patient: PatientRecord | null;
  /** Verified previous-appointment / referral reference (follow-up and referral only). */
  verification: VerifiedReference | null;
  /** Ticked on the summary and confirmed with "Confirm Appointment". */
  consent: boolean;
  /** Identifies this booking attempt to the backend so a double click / retry cannot book twice. */
  idempotencyKey: string | null;
  /** The booking request `idempotencyKey` was issued for (a different request gets a new key). */
  idempotencyFor: string | null;
  /** A message the next step shows once (e.g. "your mobile verification expired"). */
  notice: string | null;
  confirmation: BookingConfirmationDto | null;
};

export const EMPTY_BOOKING: BookingDraft = {
  doctor: null,
  hospitalId: null,
  hospital: null,
  consultationType: "new",
  mode: "in-person",
  date: null,
  time: null,
  bookingFor: null,
  relationship: "",
  otherRelationship: "",
  patient: null,
  verification: null,
  consent: false,
  idempotencyKey: null,
  idempotencyFor: null,
  notice: null,
  confirmation: null,
};

export const bookingStore = createSessionStore<BookingDraft>("tiameds.booking", EMPTY_BOOKING);

export const useBooking = bookingStore.useStore;
export const updateBooking = (patch: Partial<BookingDraft>) => bookingStore.update(patch);
export const clearBooking = () => bookingStore.clear();

/** Starts a new booking for a doctor, on their first free day, with the design's defaults. */
export function beginBooking(doctor: Doctor) {
  bookingStore.write({
    ...EMPTY_BOOKING,
    doctor,
    hospitalId: doctor.hospitalId,
    hospital: doctor.hospital,
    mode: doctor.supportedModes.length > 0 && !doctor.supportedModes.includes("IN_PERSON") ? "video" : "in-person",
    date: doctor.nextAvailable?.date ?? null,
  });
}

/** The doctor a draft is for, if they can still be booked online. */
export function bookingDoctor(draft: BookingDraft) {
  return draft.doctor && draft.doctor.nextAvailable ? draft.doctor : undefined;
}

/** Is the mobile's OTP proof still good? (Re-verify on the Patient details step when it is not.) */
export const patientProofValid = (patient: PatientRecord | null) =>
  !!patient && Date.now() - patient.verifiedAt < OTP_PROOF_MS;

/** What the backend needs to know about the booking, built from the draft (null until it is complete). */
export function bookingPayload(draft: BookingDraft): BookingPayload | null {
  const { doctor, patient } = draft;
  if (!doctor || !patient || !draft.hospitalId || !draft.date || !draft.time || !draft.bookingFor) return null;
  const relationship =
    draft.bookingFor === "self"
      ? "Self"
      : draft.relationship === "Other"
        ? draft.otherRelationship.trim()
        : draft.relationship;
  return {
    doctorId: doctor.id,
    hospitalId: draft.hospitalId,
    consultationType: toApiType(draft.consultationType),
    mode: toApiMode(draft.mode),
    date: draft.date,
    time: draft.time,
    // The wizard books as the anonymous guest, who may only book for a "GUEST" patient.
    bookingFor: "GUEST",
    guestPatient: { ...patient.guest, relationship: relationship || undefined },
    previousAppointmentRef:
      draft.consultationType === "follow-up" ? draft.verification?.reference : undefined,
    referralRef: draft.consultationType === "referral" ? draft.verification?.reference : undefined,
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Steps                                                                                       */
/* ------------------------------------------------------------------------------------------ */

export const BOOKING_ROUTES = {
  details: "/book-appointment",
  bookingFor: "/book-appointment/booking-for",
  patient: "/book-appointment/patient-details",
  verify: "/book-appointment/verify",
  review: "/book-appointment/review",
  confirmation: "/book-appointment/confirmation",
} as const;

export type BookingRoute = keyof typeof BOOKING_ROUTES;

const ORDER: BookingRoute[] = ["details", "bookingFor", "patient", "verify", "review", "confirmation"];

const needsVerification = (draft: BookingDraft) => draft.consultationType !== "new";

/** The first step whose data is missing (where a draft resumes). */
export function resumeStep(draft: BookingDraft): BookingRoute | null {
  if (!bookingDoctor(draft)) return null;
  if (draft.confirmation) return "confirmation";
  if (!draft.hospitalId || !draft.date || !draft.time) return "details";
  if (!draft.bookingFor) return "bookingFor";
  if (!draft.patient || !patientProofValid(draft.patient)) return "patient";
  if (needsVerification(draft) && !draft.verification) return "verify";
  return "review";
}

/** Where to send someone who opens a step they can't see yet. */
export const resumeHref = (draft: BookingDraft) => {
  const step = resumeStep(draft);
  return step ? BOOKING_ROUTES[step] : "/find-doctor";
};

/**
 * A step can be opened once every earlier step is complete. Verification only exists for
 * follow-up and referral consultations, and a confirmed booking can only show its confirmation.
 */
export function canOpenStep(step: BookingRoute, draft: BookingDraft) {
  const resume = resumeStep(draft);
  if (!resume) return false;
  if (resume === "confirmation") return step === "confirmation";
  if (step === "confirmation") return false;
  if (step === "verify" && !needsVerification(draft)) return false;
  return ORDER.indexOf(step) <= ORDER.indexOf(resume);
}

/** The step after this one ("Continue"). */
export function nextStep(step: BookingRoute, draft: BookingDraft): BookingRoute {
  const after = ORDER[ORDER.indexOf(step) + 1];
  return after === "verify" && !needsVerification(draft) ? "review" : after;
}

/** The step before this one ("Back"); `null` from the first step (back to Find a Doctor). */
export function previousStep(step: BookingRoute, draft: BookingDraft): BookingRoute | null {
  const index = ORDER.indexOf(step);
  if (index <= 0) return null;
  const before = ORDER[index - 1];
  return before === "verify" && !needsVerification(draft) ? "patient" : before;
}
