import { get } from "./client";
import type {
  AvailabilityDto,
  ConsultationMode,
  DoctorDto,
  DoctorHospitalDto,
  DoctorSearchDto,
  DoctorSortParam,
  SlotsDto,
} from "./types";

export type DoctorSearchParams = {
  q?: string;
  specialty?: string;
  /** Hospital id ("bengaluru") or city. */
  hospital?: string;
  language?: string;
  mode?: ConsultationMode;
  sort?: DoctorSortParam;
  /** 1-based. */
  page?: number;
  size?: number;
};

export const searchDoctors = (params: DoctorSearchParams, signal?: AbortSignal) =>
  get<DoctorSearchDto>("/doctors", { query: { ...params }, signal });

/** One doctor by slug. Rejects with 404 `DOCTOR_NOT_FOUND` for an unknown one. */
export const fetchDoctor = (slug: string, signal?: AbortSignal) =>
  get<DoctorDto>(`/doctors/${encodeURIComponent(slug)}`, { signal });

export const fetchDoctorHospitals = (slug: string, signal?: AbortSignal) =>
  get<DoctorHospitalDto[]>(`/doctors/${encodeURIComponent(slug)}/hospitals`, { signal });

export type AvailabilityParams = {
  hospitalId?: string;
  mode?: ConsultationMode;
  /** First day of the strip, `yyyy-MM-dd`; defaults to today. */
  from?: string;
  /** How many days to return. */
  days?: number;
};

/** Days with a slot count, for the date strip and the calendar. */
export const fetchAvailability = (slug: string, params: AvailabilityParams, signal?: AbortSignal) =>
  get<AvailabilityDto>(`/doctors/${encodeURIComponent(slug)}/availability`, {
    query: { ...params },
    signal,
  });

export type SlotsParams = { hospitalId?: string; mode?: ConsultationMode; date: string };

/** The day's slots grouped Morning / Afternoon / Evening, taken ones marked unavailable. */
export const fetchSlots = (slug: string, params: SlotsParams, signal?: AbortSignal) =>
  get<SlotsDto>(`/doctors/${encodeURIComponent(slug)}/slots`, { query: { ...params }, signal });
