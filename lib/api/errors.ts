/** One entry of a `VALIDATION_FAILED` response: the request field and what is wrong with it. */
export type FieldError = { field: string; message: string };

/**
 * Anything that goes wrong talking to the backend.
 *  - `status === 0`  the request never got an answer (offline, CORS, timeout, API URL not set)
 *  - otherwise       the HTTP status, with the backend's `code` ("SLOT_UNAVAILABLE", …) and message
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly fieldErrors: FieldError[];

  constructor(init: { status: number; message: string; code?: string | null; fieldErrors?: FieldError[] }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code ?? null;
    this.fieldErrors = init.fieldErrors ?? [];
  }

  /** The browser could not reach the backend at all. */
  get isNetwork() {
    return this.status === 0;
  }

  /** 401: the token is missing, expired or rejected. */
  get isUnauthorized() {
    return this.status === 401;
  }

  /** The message for one request field, when the backend flagged it. */
  fieldMessage(field: string) {
    return this.fieldErrors.find((e) => e.field === field)?.message;
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

export const hasCode = (error: unknown, ...codes: string[]) =>
  isApiError(error) && error.code !== null && codes.includes(error.code);

export const NETWORK_MESSAGE = "We couldn't reach TiaMeds. Check your connection and try again.";

/** The sentence to show for a failed call: the backend's own message, or `fallback` for network errors. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (isApiError(error)) {
    if (error.isNetwork) return NETWORK_MESSAGE;
    return error.message || fallback;
  }
  return fallback;
}
