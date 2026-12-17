import { get } from "./client";
import type { ConsentFormDto, HospitalDto, SpecialtyDto } from "./types";

/** The TiaMeds hospitals that take online bookings. */
export const fetchHospitals = (signal?: AbortSignal) => get<HospitalDto[]>("/hospitals", { signal });

/** Specialties with how many bookable doctors each has. */
export const fetchSpecialties = (signal?: AbortSignal) => get<SpecialtyDto[]>("/specialties", { signal });

/** The consent text shown above the "I agree" checkbox. */
export const fetchConsent = (kind: "booking" | "family-member", signal?: AbortSignal) =>
  get<ConsentFormDto>(`/consents/${kind}`, { signal });
