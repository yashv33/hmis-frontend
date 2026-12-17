import { searchDoctors as apiSearchDoctors } from "@/lib/api/doctors";
import type { DoctorSortParam } from "@/lib/api/types";
import { toDoctor } from "./doctors";
import { PAGE_SIZE, type DoctorQuery, type SortKey } from "./query";
import type { Doctor } from "./types";

export type SearchResult = {
  doctors: Doctor[];
  total: number;
  page: number;
  pageCount: number;
  /** 1-based index of the first / last doctor on this page (0 when there are no results). */
  from: number;
  to: number;
};

/** The page's sort keys → the backend's `sort` values. */
const SORT_PARAM: Record<SortKey, DoctorSortParam> = {
  earliest: "earliestAvailable",
  experience: "experience",
  name: "name",
};

export type Criteria = Pick<DoctorQuery, "q" | "specialty" | "hospital">;

const filters = ({ q, specialty, hospital }: Criteria) => ({
  q: q || undefined,
  specialty: specialty || undefined,
  hospital: hospital || undefined,
});

/** `GET /doctors` for the page's query. */
export async function searchDoctors(query: DoctorQuery, signal?: AbortSignal): Promise<SearchResult> {
  const dto = await apiSearchDoctors(
    { ...filters(query), sort: SORT_PARAM[query.sort], page: query.page, size: PAGE_SIZE },
    signal,
  );
  return {
    doctors: dto.doctors.map(toDoctor),
    total: dto.total,
    page: dto.page,
    pageCount: Math.max(1, dto.pageCount),
    from: dto.from,
    to: dto.to,
  };
}

/** How many doctors match: the filter panel's "N doctors match your filters" line. */
export async function countDoctors(criteria: Criteria, signal?: AbortSignal): Promise<number> {
  const dto = await apiSearchDoctors({ ...filters(criteria), size: 1 }, signal);
  return dto.total;
}
