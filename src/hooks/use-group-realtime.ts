"use client";

import { useEffect, useRef } from "react";
import {
  getSupabaseBrowser,
  isSupabaseRealtimeConfigured,
} from "@/lib/supabase/browser";

const POLL_FALLBACK_MS = 15_000;

/**
 * Subscribe to group updates via Supabase Realtime Broadcast on
 * `kocok-group-${groupId}` / event `group-updated`.
 *
 * Postgres lives on Neon, so `postgres_changes` never fires — servers emit
 * Broadcast after contribution / settle / payout / start / round close.
 * When Supabase isn't configured, falls back to a 15s poll.
 */
export function useGroupRealtime(
  groupId: string | undefined,
  onChange: () => void
) {
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!groupId) return;

    if (!isSupabaseRealtimeConfigured()) {
      const timer = setInterval(() => {
        onChangeRef.current();
      }, POLL_FALLBACK_MS);
      return () => clearInterval(timer);
    }

    const supabase = getSupabaseBrowser();
    if (!supabase) {
      const timer = setInterval(() => {
        onChangeRef.current();
      }, POLL_FALLBACK_MS);
      return () => clearInterval(timer);
    }

    const channel = supabase
      .channel(`kocok-group-${groupId}`)
      .on("broadcast", { event: "group-updated" }, () => {
        onChangeRef.current();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [groupId]);
}
