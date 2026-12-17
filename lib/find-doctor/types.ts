import type { ConsultationMode } from "@/lib/api/types";

/** A hospital's city ("Bengaluru"): the hospital name is derived from it for display. */
export type Hospital = string;

/** One hospital where a doctor takes online bookings. `id` is the backend slug ("bengaluru"). */
export type DoctorHospital = { id: string; city: Hospital };

/** A doctor as the screens use them (mapped from the backend's `DoctorDto` by `toDoctor`). */
export type Doctor = {
  /** The doctor's slug ("rajesh-kumar"): the id used in URLs and in every API call. */
  id: string;
  /** "Dr. Rajesh Kumar" — qualifications are appended for display. */
  name: string;
  qualifications: string[];
  /** Shown on the card ("Cardiology"); Figma calls this line "Department and Hospital". */
  specialty: string;
  /** Hospital department the specialty belongs to (not shown on the cards). */
  department: string;
  /** City of the hospital the card shows: the one with the earliest slot. */
  hospital: Hospital;
  /** Backend id of that hospital, sent as `hospitalId` when asking for slots and booking. */
  hospitalId: string;
  /** Every hospital the doctor takes online bookings at. */
  hospitals: DoctorHospital[];
  experienceYears: number;
  /** Consultation fee in INR. Shown as information only: the fee is paid at the hospital. */
  fee: number;
  languages: string[];
  /** Extra search terms ("chest pain"). */
  conditions: string[];
  /** Portrait path ("/images/doctors/rajesh-kumar.png"). Doctors without one get the placeholder avatar. */
  photo?: string;
  /** Consultation modes the doctor offers. */
  supportedModes: ConsultationMode[];
  /**
   * Next bookable slot, or `null` when online booking is not available for this doctor
   * ("Call us to book a time"). `icon` is which marker the design draws in front of the label:
   * a green dot (today / tomorrow) or a calendar icon (later).
   */
  nextAvailable: { date: string; time: string; label: string; icon: "dot" | "calendar" } | null;
};
