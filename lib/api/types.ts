/**
 * The backend's JSON contract (hmis-backend, `/api/v1`). Dates are `yyyy-MM-dd`, times `HH:mm`,
 * enums UPPER_SNAKE_CASE, money is INR. Every response is wrapped in `ApiEnvelope`; the client
 * unwraps it, so the endpoint modules return `data` directly.
 */

export type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  code?: string;
  data?: T;
};

/* ------------------------------------------------------------------------------------------ */
/* Enums                                                                                       */
/* ------------------------------------------------------------------------------------------ */

export type Gender = "MALE" | "FEMALE" | "OTHER";
export type ConsultationType = "NEW" | "FOLLOW_UP" | "REFERRAL";
export type ConsultationMode = "IN_PERSON" | "VIDEO";
export type BookingFor = "SELF" | "FAMILY_MEMBER" | "GUEST";
export type AppointmentDisplayStatus = "CONFIRMED" | "RESCHEDULED" | "COMPLETED" | "CANCELLED";
export type AppointmentLifecycle = "CONFIRMED" | "COMPLETED" | "CANCELLED";
export type EligibilityStatus = "ELIGIBLE" | "NOT_ELIGIBLE" | "VERIFICATION_REQUIRED";
export type RegistrationStatus = "REGISTERED" | "REGISTRATION_PENDING";
export type OtpPurpose =
  | "LOGIN"
  | "PROFILE_MOBILE"
  | "PROFILE_EMAIL"
  | "FAMILY_VERIFY"
  | "GUEST_PATIENT"
  | "APPOINTMENT_LOOKUP"
  | "PASSWORD_RESET";
export type DoctorSortParam = "earliestAvailable" | "experience" | "name";
export type SlotPeriod = "MORNING" | "AFTERNOON" | "EVENING";

/* ------------------------------------------------------------------------------------------ */
/* Directory: hospitals, specialties, consent                                                  */
/* ------------------------------------------------------------------------------------------ */

export type HospitalDto = {
  id: string;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string | null;
  directionsUrl: string | null;
};

export type SpecialtyDto = {
  name: string;
  department: string;
  description: string;
  doctorCount: number;
  conditions: string[];
};

export type ConsentFormDto = { version: string; title: string; content: string };

/* ------------------------------------------------------------------------------------------ */
/* Doctors                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export type HospitalRefDto = { id: string; name: string; city: string };

export type NextAvailableDto = {
  date: string;
  time: string;
  /** "Today, 10:30 AM" — the line the card prints. */
  label: string;
  icon: "dot" | "calendar";
};

export type DoctorDto = {
  /** The doctor's slug ("rajesh-kumar"): the id used in URLs and in every other call. */
  id: string;
  name: string;
  qualifications: string[];
  specialty: string;
  department: string;
  hospital: HospitalRefDto;
  hospitals: HospitalRefDto[];
  experienceYears: number;
  consultationFee: number;
  currency: string;
  languages: string[];
  conditions: string[];
  photoUrl: string | null;
  onlineBookingEnabled: boolean;
  supportedModes: ConsultationMode[];
  nextAvailable: NextAvailableDto | null;
  callForAssistance: boolean;
  bio: string | null;
};

export type DoctorSearchDto = {
  doctors: DoctorDto[];
  total: number;
  page: number;
  pageCount: number;
  /** 1-based range of the results on this page ("Showing 1–6 of 24"). */
  from: number;
  to: number;
};

export type DoctorHospitalDto = {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string | null;
  directionsUrl: string | null;
  consultationFee: number;
  supportedModes: ConsultationMode[];
};

export type AvailabilityDayDto = {
  date: string;
  /** "Tue" */
  day: string;
  /** Two digits, "05". */
  dayOfMonth: string;
  /** "Nov" */
  month: string;
  slotCount: number;
  noSlots: boolean;
};

export type AvailabilityDto = {
  doctorId: string;
  hospitalId: string;
  mode: ConsultationMode;
  days: AvailabilityDayDto[];
};

export type SlotDto = { time: string; available: boolean };

export type SlotGroupDto = { period: SlotPeriod; label: string; slots: SlotDto[] };

export type SlotsDto = {
  doctorId: string;
  hospitalId: string;
  mode: ConsultationMode;
  date: string;
  availableCount: number;
  groups: SlotGroupDto[];
};

/* ------------------------------------------------------------------------------------------ */
/* OTP and authentication                                                                      */
/* ------------------------------------------------------------------------------------------ */

export type OtpSendDto = {
  otpId: string;
  resendAfterSeconds: number;
  expiresInSeconds: number;
  /** "+91 98XXX XX210" */
  maskedTarget: string;
};

export type OtpVerifyDto = {
  verified: boolean;
  /** Proof of the verified OTP, spent by the next call (verify-existing, lookup, reset-password …). */
  verificationToken: string;
  expiresInSeconds: number;
};

export type AccountUserDto = {
  accountRef: string;
  accountName: string;
  mobile: string | null;
  email: string | null;
  role: string;
};

export type AuthDto = {
  accessToken: string;
  tokenType: string;
  /** Seconds. */
  expiresIn: number;
  refreshToken: string;
  refreshExpiresIn: number;
  user: AccountUserDto;
};

export type GuestDto = {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  role: string;
  guestId: string;
};

/* ------------------------------------------------------------------------------------------ */
/* Patients                                                                                    */
/* ------------------------------------------------------------------------------------------ */

export type GuestPatientPayload = {
  uhid?: string;
  name?: string;
  dob?: string;
  gender?: Gender;
  mobile?: string;
  otpVerificationToken?: string;
  relationship?: string;
  guardianName?: string;
  contactName?: string;
  email?: string;
};

export type GuestVerifyDto = {
  status: "EXISTING" | "NEW";
  patientId: string | null;
  uhid: string | null;
  name: string;
  age: number | null;
  gender: Gender | null;
  registrationStatus: RegistrationStatus | null;
  maskedMobile: string | null;
  message: string | null;
};

/* ------------------------------------------------------------------------------------------ */
/* Appointments                                                                                */
/* ------------------------------------------------------------------------------------------ */

export type DoctorRefDto = { id: string; name: string; specialty: string };

export type HospitalLocationDto = {
  id: string;
  name: string;
  address: string;
  city: string;
  directionsUrl: string | null;
};

export type PatientSummaryDto = {
  patientId: string | null;
  name: string;
  uhid: string | null;
  registrationStatus: RegistrationStatus | null;
  tempRegistrationId: string | null;
  age: number | null;
  gender: Gender | null;
};

export type BookingContactDto = {
  name: string | null;
  mobile: string | null;
  maskedMobile: string | null;
  email: string | null;
  verified: boolean;
};

export type ChargesDto = {
  fee: number;
  discount: number;
  /** "As applicable" */
  taxNote: string;
  total: number;
  /** "500 + applicable tax" */
  totalLabel: string;
  currency: string;
  /** Always "HOSPITAL": nothing is collected online. */
  payableAt: string;
};

export type SlotRefDto = { date: string; time: string };

export type CancellationInfoDto = {
  reason: string;
  otherReason: string | null;
  cancelledAt: string;
};

export type AppointmentView = {
  appointmentRef: string;
  /** What the screens show: CONFIRMED, RESCHEDULED, COMPLETED or CANCELLED. */
  status: AppointmentDisplayStatus;
  appointmentStatus: AppointmentLifecycle;
  consultationType: ConsultationType;
  mode: ConsultationMode;
  date: string;
  time: string;
  endTime: string;
  doctor: DoctorRefDto;
  hospital: HospitalLocationDto;
  patient: PatientSummaryDto;
  bookingContact: BookingContactDto;
  charges: ChargesDto;
  eligibleUntil: string | null;
  previousAppointmentRef: string | null;
  referralRef: string | null;
  rescheduleCount: number;
  previous: SlotRefDto | null;
  cancellation: CancellationInfoDto | null;
  canReschedule: boolean;
  canCancel: boolean;
  rescheduleBlockedReason: string | null;
  cancelBlockedReason: string | null;
  createdAt: string;
};

export type AppointmentListDto = {
  appointments: AppointmentView[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  tab: string;
  emptyMessage: string | null;
};

export type EligibilityDto = {
  status: EligibilityStatus;
  reason: string | null;
  suggestion: { action: string; message: string } | null;
  // follow-up
  previousAppointmentRef?: string;
  previousConsultationDate?: string;
  doctor?: DoctorRefDto;
  hospital?: HospitalLocationDto;
  followUpDays?: number;
  // referral
  referralRef?: string;
  referringDoctor?: string;
  referredSpecialty?: string;
  referredDoctor?: string;
  validUntil?: string;
};

export type BookingPayload = {
  doctorId: string;
  hospitalId?: string;
  consultationType: ConsultationType;
  mode?: ConsultationMode;
  date: string;
  time: string;
  bookingFor: BookingFor;
  patientId?: string;
  guestPatient?: GuestPatientPayload;
  previousAppointmentRef?: string;
  referralRef?: string;
  consentAccepted?: boolean;
};

export type FollowUpEligibilityPayload = {
  doctorId: string;
  patientId?: string;
  guestPatient?: GuestPatientPayload;
  previousAppointmentRef: string;
  appointmentDate?: string;
};

export type ReferralEligibilityPayload = {
  doctorId: string;
  patientId?: string;
  guestPatient?: GuestPatientPayload;
  referralRef: string;
  appointmentDate?: string;
};

export type QuoteDto = {
  doctor: DoctorRefDto;
  hospital: HospitalLocationDto;
  appointment: {
    date: string;
    time: string;
    endTime: string;
    consultationType: ConsultationType;
    mode: ConsultationMode;
  };
  patient: PatientSummaryDto;
  bookingContact: BookingContactDto;
  charges: ChargesDto;
  consentRequired: boolean;
  slotAvailable: boolean;
};

export type BookingConfirmationDto = {
  appointment: AppointmentView;
  /** "TPR000045" while the patient's hospital registration is still pending, otherwise null. */
  tempRegistrationId: string | null;
  hospitalLocation: HospitalLocationDto;
  beforeYouVisit: string[];
  notification: { sent: boolean; status: string; channel: string | null; to: string | null } | null;
};

export type LookupPayload = { ref: string; mobile: string; otpVerificationToken: string };

export type LookupDto = {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  appointment: AppointmentView;
};

/* ------------------------------------------------------------------------------------------ */
/* Reschedule and cancel                                                                       */
/* ------------------------------------------------------------------------------------------ */

export type RescheduleDayDto = AvailabilityDayDto & { outsideEligibility: boolean };

export type RescheduleOptionsDto = {
  allowed: boolean;
  title: string | null;
  reason: string | null;
  appointment: AppointmentView;
  maxReschedules: number;
  rescheduleCount: number;
  eligibleUntil: string | null;
  availability: RescheduleDayDto[];
  slots: SlotsDto | null;
};

export type ReschedulePreviewDto = {
  existing: SlotRefDto;
  proposed: SlotRefDto;
  slotAvailable: boolean;
  eligible: boolean;
  message: string | null;
};

export type RescheduleDto = {
  message: string;
  appointment: AppointmentView;
  previous: SlotRefDto;
};

export type CancellationReason = { code: string; label: string };

export type CancelOptionsDto = {
  allowed: boolean;
  title: string | null;
  reason: string | null;
  appointment: AppointmentView;
  reasons: CancellationReason[];
  otherReasonMaxLength: number;
};

export type CancelDto = {
  state: string;
  message: string;
  appointment: AppointmentView;
};
