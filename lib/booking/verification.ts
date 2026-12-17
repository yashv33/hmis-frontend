import { checkFollowUp, checkReferral } from "@/lib/api/appointments";
import type { EligibilityDto } from "@/lib/api/types";
import { hospitalName } from "@/lib/find-doctor/doctors";
import { addDays, formatDate, parseISODate, toISODate } from "./dates";
import type { BookingDraft } from "./store";

export type VerifyKind = "follow-up" | "referral";
export type Eligibility = "eligible" | "not-eligible" | "verification-required";

/** What the Verify step draws for a result from `POST /appointments/eligibility/{follow-up|referral}`. */
export type VerifyResult = {
  status: Eligibility;
  /** Summary rows above the eligibility row. */
  rows: [string, string][];
  /** The "Follow-up Eligibility" / "Referral Eligibility" label. */
  eligibilityLabel: string;
  /** Shown when eligible — after the eligibility row (follow-up) or before it (referral). */
  validityRow?: [string, string];
  validityPosition?: "before" | "after";
  /** Explanation under the summary when not eligible / verification is required. */
  message?: string;
};

/** Reference formats the backend accepts: APT + 6 digits (a completed visit), REF + 6 digits (a referral). */
export const REFERENCE_FORMAT: Record<VerifyKind, { label: string; example: string; pattern: RegExp }> = {
  "follow-up": { label: "Previous Appointment Reference", example: "APT000099", pattern: /^APT\d{6}$/ },
  referral: { label: "Referral Reference", example: "REF000045", pattern: /^REF\d{6}$/ },
};

export const normalizeVerifyReference = (value: string) => value.replace(/\s+/g, "").toUpperCase();

/** Does the typed reference look right for this kind? Returns the message to show when it does not. */
export function referenceProblem(kind: VerifyKind, reference: string) {
  const format = REFERENCE_FORMAT[kind];
  return format.pattern.test(normalizeVerifyReference(reference))
    ? null
    : `Enter the reference like ${format.example}.`;
}

const STATUS: Record<EligibilityDto["status"], Eligibility> = {
  ELIGIBLE: "eligible",
  NOT_ELIGIBLE: "not-eligible",
  VERIFICATION_REQUIRED: "verification-required",
};

/** Maps the backend's answer to the rows the screen draws. */
export function describeEligibility(kind: VerifyKind, dto: EligibilityDto): VerifyResult {
  const status = STATUS[dto.status];
  const message = status === "eligible" ? undefined : (dto.reason ?? undefined);

  if (kind === "follow-up") {
    const rows: [string, string][] = [];
    if (dto.previousConsultationDate) rows.push(["Previous Consultation Date", formatDate(dto.previousConsultationDate)]);
    if (dto.doctor) rows.push(["Previous Consulting Doctor", dto.doctor.name]);
    if (dto.hospital) rows.push(["Previous Consultation Hospital", hospitalName(dto.hospital.city)]);
    const end =
      status === "eligible" && dto.previousConsultationDate && dto.followUpDays
        ? toISODate(addDays(parseISODate(dto.previousConsultationDate), dto.followUpDays))
        : null;
    return {
      status,
      rows,
      eligibilityLabel: "Follow-up Eligibility",
      validityRow: end ? ["Follow-up Validity End Date", formatDate(end)] : undefined,
      validityPosition: "after",
      message,
    };
  }

  const rows: [string, string][] = [];
  if (dto.referringDoctor) rows.push(["Referring Doctor", dto.referringDoctor]);
  // The backend only reports an eligible referral as active; for the others the message says why.
  if (status === "eligible") rows.push(["Referral Status", "Active"]);
  if (dto.referredSpecialty) rows.push(["Referred Specialty", dto.referredSpecialty]);
  if (dto.referredDoctor) rows.push(["Referred Doctor", dto.referredDoctor]);
  return {
    status,
    rows,
    eligibilityLabel: "Referral Eligibility",
    validityRow:
      status === "eligible" && dto.validUntil ? ["Referral Validity End Date", formatDate(dto.validUntil)] : undefined,
    validityPosition: "before",
    message,
  };
}

/**
 * Asks the backend whether the typed reference may be used for this booking. Throws `ApiError`
 * (400 `VALIDATION_FAILED` for a malformed reference, 400 `OTP_NOT_VERIFIED` when the mobile
 * verification has lapsed).
 */
export async function verifyReference(
  kind: VerifyKind,
  reference: string,
  draft: BookingDraft,
  signal?: AbortSignal,
): Promise<{ dto: EligibilityDto; result: VerifyResult }> {
  const ref = normalizeVerifyReference(reference);
  const common = {
    doctorId: draft.doctor!.id,
    guestPatient: draft.patient!.guest,
    appointmentDate: draft.date ?? undefined,
  };
  const dto =
    kind === "follow-up"
      ? await checkFollowUp({ ...common, previousAppointmentRef: ref }, signal)
      : await checkReferral({ ...common, referralRef: ref }, signal);
  return { dto, result: describeEligibility(kind, dto) };
}
