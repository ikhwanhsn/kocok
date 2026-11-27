import {
  getSupabaseAdmin,
  isSupabaseStorageConfigured,
} from "@/server/storage/supabase";

/**
 * Best-effort Realtime Broadcast on `kocok-group-${groupId}`.
 * Postgres is on Neon — clients listen for this instead of postgres_changes.
 * No-ops when Supabase isn't configured; never throws into callers.
 */
export async function broadcastGroupUpdated(groupId: string): Promise<void> {
  if (!isSupabaseStorageConfigured()) return;

  try {
    const supabase = getSupabaseAdmin();
    const channel = supabase.channel(`kocok-group-${groupId}`);
    try {
      await channel.httpSend("group-updated", { groupId });
    } finally {
      await supabase.removeChannel(channel);
    }
  } catch {
    // Realtime is optional; mutations must still succeed.
  }
}
