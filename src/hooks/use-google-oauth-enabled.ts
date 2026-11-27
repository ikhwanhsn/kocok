"use client";

import { useEffect, useState } from "react";

/**
 * Whether direct Google OAuth is configured on the server (reported by
 * `/api/health`). Returns `false` until known, so the button never shows a
 * path that would only fail with 503.
 */
export function useGoogleOAuthEnabled(demoMode: boolean): boolean {
  const [enabled, setEnabled] = useState(demoMode);

  useEffect(() => {
    if (demoMode) return;
    let cancelled = false;
    fetch("/api/health", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!cancelled) setEnabled(Boolean(body?.data?.googleOAuth));
      })
      .catch(() => {
        if (!cancelled) setEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, [demoMode]);

  return enabled;
}
