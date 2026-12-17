/**
 * Where the backend lives. `NEXT_PUBLIC_*` variables are inlined at build time, so the literal
 * `process.env.NEXT_PUBLIC_API_BASE_URL` must be written out (no destructuring, no indexing) and
 * `next dev` restarted after a change. The value is the public API root including `/api/v1`.
 */
const configured = process.env.NEXT_PUBLIC_API_BASE_URL;

/** No trailing slash. Empty when the variable is missing: requests then fail with a clear error. */
export const API_BASE_URL = (configured ?? "").trim().replace(/\/+$/, "");

/** How long a request may take before it is abandoned (the backend answers in well under a second). */
export const REQUEST_TIMEOUT_MS = 15_000;
