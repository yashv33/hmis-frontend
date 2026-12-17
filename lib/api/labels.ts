import type { ConsultationMode, ConsultationType, Gender } from "./types";

/** Display text for the backend's enums. */

export const consultationTypeText = (type: ConsultationType) =>
  ({ NEW: "New Consultation", FOLLOW_UP: "Follow-up Consultation", REFERRAL: "Referral Consultation" })[type];

export const consultationModeText = (mode: ConsultationMode) =>
  mode === "VIDEO" ? "Video" : "In-person";

export const genderText = (gender: Gender | null | undefined) =>
  gender ? { MALE: "Male", FEMALE: "Female", OTHER: "Other" }[gender] : "";

/** 1500 → "₹1,500" */
export const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
