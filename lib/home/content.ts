import type { IconName } from "@/components/ui/icon";
import type { HospitalDto, SpecialtyDto } from "@/lib/api/types";
import { hospitalName } from "@/lib/find-doctor/doctors";

/**
 * Content for the public homepage (Figma "G-01.00 Homepage - Option B" 123:16733). The trust tiles
 * are the design's own text; the specialties and hospitals come from the backend and link to the
 * Find a Doctor page filtered the way its URL query params understand (`specialty`, `hospital`).
 */

export const TRUST_TILES: { title: string; text: string; icon: IconName }[] = [
  { title: "8 hospitals, one network", text: "Book at any TiaMeds hospital", icon: "building-office-trust" },
  { title: "Experienced doctors", text: "40+ medical and surgical specialties", icon: "user-group-trust" },
  { title: "Easy booking", text: "No account needed, just your mobile number", icon: "calendar-trust" },
  { title: "Secure and private", text: "Verified by OTP before you confirm", icon: "shield-check-trust" },
];

export type HomeSpecialty = {
  id: string;
  name: string;
  description: string;
  doctors: number;
  icon: IconName;
  href: string;
  /** The mobile frame lists six specialties; Hematology and General Medicine are desktop only. */
  mobile: boolean;
};

/** The design's order (desktop reads column-wise) and icons; a specialty the design has no icon for gets the general one. */
const SPECIALTY_ORDER = [
  "Cardiology",
  "Orthopaedics",
  "Paediatrics",
  "Neurology",
  "Dermatology",
  "Hematology",
  "Ophthalmology",
  "General Medicine",
];
const SPECIALTY_ICONS: Record<string, IconName> = {
  Cardiology: "specialty-cardiology",
  Orthopaedics: "specialty-orthopaedics",
  Paediatrics: "specialty-paediatrics",
  Neurology: "specialty-neurology",
  Dermatology: "specialty-dermatology",
  Hematology: "specialty-hematology",
  Ophthalmology: "specialty-ophthalmology",
  "General Medicine": "specialty-general-medicine",
};
const DESKTOP_ONLY = new Set(["Hematology", "General Medicine"]);

/** Specialties from `GET /specialties`, in the design's order (unknown ones last, alphabetically). */
export function toHomeSpecialties(specialties: SpecialtyDto[]): HomeSpecialty[] {
  const rank = (name: string) => {
    const index = SPECIALTY_ORDER.indexOf(name);
    return index === -1 ? SPECIALTY_ORDER.length : index;
  };
  return [...specialties]
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
    .map((s) => ({
      id: s.name.toLowerCase().replace(/\s+/g, "-"),
      name: s.name,
      description: s.description,
      doctors: s.doctorCount,
      icon: SPECIALTY_ICONS[s.name] ?? "specialty-general-medicine",
      href: `/find-doctor?specialty=${encodeURIComponent(s.name)}`,
      mobile: !DESKTOP_ONLY.has(s.name),
    }));
}

export type HomeHospital = {
  id: string;
  name: string;
  location: string;
  bookHref: string;
  directionsHref: string;
};

/** Hospitals from `GET /hospitals`. */
export function toHomeHospitals(hospitals: HospitalDto[]): HomeHospital[] {
  return hospitals.map((h) => ({
    id: h.id,
    name: hospitalName(h.city),
    location: `${h.city}, ${h.state}`,
    bookHref: `/find-doctor?hospital=${encodeURIComponent(h.city)}`,
    directionsHref:
      h.directionsUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`TiaMeds Hospital ${h.city}`)}`,
  }));
}
