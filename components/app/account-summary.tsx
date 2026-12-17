"use client";

import { AccountAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { formatMobile, normalizeMobile } from "@/lib/login/validation";
import { useAccountUser } from "@/lib/session/auth";

/** "9876543210" → "+91 98765 43210"; anything that is not a 10-digit number is shown as the backend has it. */
function phoneLabel(mobile: string | null): string | null {
  if (!mobile) return null;
  const digits = normalizeMobile(mobile);
  return digits.length === 10 ? formatMobile(digits) : mobile;
}

/**
 * Figma "Account Summary" — 40px avatar, name (Work Sans 20/28 semibold) and phone number
 * (Work Sans 14/20 medium) of the signed-in account. Used at the top of the account dropdown
 * (246:1431, 12px padding) and of the mobile menu (246:1512, lavender card). Draws nothing without
 * a signed-in account. A name too long for the card is cut with an ellipsis rather than spilling out.
 */
export function AccountSummary({ className }: { className?: string }) {
  const user = useAccountUser();
  if (!user) return null;
  const phone = phoneLabel(user.mobile);

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <AccountAvatar size="md" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="truncate font-heading text-h6 font-semibold text-pneutral-900">
          {user.accountName}
        </p>
        {phone && (
          <p className="truncate font-heading text-typo-md font-medium text-pneutral-700">{phone}</p>
        )}
      </div>
    </div>
  );
}
