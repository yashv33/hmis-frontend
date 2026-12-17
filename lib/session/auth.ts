"use client";

import { logout } from "@/lib/api/auth";
import { useAccountSession } from "@/lib/api/session";
import type { AccountUserDto } from "@/lib/api/types";

/**
 * Who is signed in, from the real session kept by `lib/api/session.ts` (set by `login()` in
 * `lib/api/auth.ts`). The public pages (homepage, Find a Doctor, the booking steps) render the guest
 * header — with the Login button — until someone logs in on /login; then the same pages render the
 * account header instead.
 */

/** `false` on the server and during hydration, so the first paint is always the guest chrome. */
export const useSignedIn = (): boolean => useAccountSession() !== null;

/** The signed-in patient (name, mobile, e-mail), or `null` for a guest. */
export const useAccountUser = (): AccountUserDto | null => useAccountSession()?.user ?? null;

/**
 * Signs out: the session is forgotten at once (the header switches to the guest chrome
 * immediately); revoking the refresh token on the backend follows in the background.
 */
export function signOut(): Promise<void> {
  return logout();
}
