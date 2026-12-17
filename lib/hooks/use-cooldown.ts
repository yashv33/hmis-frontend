"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * A whole-second countdown that is started on demand (e.g. "Resend OTP in 28s" after a code was
 * sent). It follows a deadline rather than counting ticks, so it stays right in background tabs.
 */
export function useCooldown() {
  const [remaining, setRemaining] = useState(0);
  const [deadline, setDeadline] = useState(0);

  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [deadline]);

  const start = useCallback((seconds: number) => {
    setRemaining(seconds);
    setDeadline(Date.now() + seconds * 1000);
  }, []);

  return { remaining, ready: remaining === 0, start };
}
