import { rupees } from "@/lib/api/labels";

export { rupees };

/**
 * The consultation fee is not collected online: the booking is confirmed at once and the fee is
 * paid at the hospital (the backend's charges always say `payableAt: "HOSPITAL"`).
 */
export const PAYMENT_REQUIREMENT_LABEL = "Pay at Hospital";
