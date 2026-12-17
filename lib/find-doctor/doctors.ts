import type { DoctorDto } from "@/lib/api/types";
import type { Doctor, Hospital } from "./types";

/** Maps the backend's doctor to the shape the screens use. */
export function toDoctor(dto: DoctorDto): Doctor {
  const hospitals = dto.hospitals.length > 0 ? dto.hospitals : dto.hospital ? [dto.hospital] : [];
  return {
    id: dto.id,
    name: dto.name,
    qualifications: dto.qualifications,
    specialty: dto.specialty,
    department: dto.department,
    hospital: dto.hospital?.city ?? hospitals[0]?.city ?? "",
    hospitalId: dto.hospital?.id ?? hospitals[0]?.id ?? "",
    hospitals: hospitals.map((h) => ({ id: h.id, city: h.city })),
    experienceYears: dto.experienceYears,
    fee: dto.consultationFee,
    languages: dto.languages,
    conditions: dto.conditions,
    photo: dto.photoUrl ?? undefined,
    supportedModes: dto.supportedModes,
    nextAvailable: dto.nextAvailable
      ? {
          date: dto.nextAvailable.date,
          time: dto.nextAvailable.time,
          label: dto.nextAvailable.label,
          icon: dto.nextAvailable.icon,
        }
      : null,
  };
}

/** "Dr. Rajesh Kumar, MBBS, MD" */
export const doctorTitle = (d: Doctor) => [d.name, ...d.qualifications].join(", ");

/** "TiaMeds Hospital – Bengaluru" */
export const hospitalName = (hospital: Hospital) => `TiaMeds Hospital – ${hospital}`;
/** "Cardiology · TiaMeds Hospital – Bengaluru" */
export const doctorSubtitle = (d: Doctor) => `${d.specialty} · ${hospitalName(d.hospital)}`;
export const experienceLabel = (d: Doctor) => `${d.experienceYears} Years Experience`;
