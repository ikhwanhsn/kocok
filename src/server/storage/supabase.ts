import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { getEnv } from "@/server/env";
import { unavailable } from "@/server/http/errors";

const VOICE_BUCKET = "voice-clips";

let adminClient: SupabaseClient | null = null;

/** Server-only Supabase client (service role). Never import from client components. */
export function getSupabaseAdmin(): SupabaseClient {
  if (adminClient) return adminClient;
  const env = getEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw unavailable(
      "Supabase Storage belum dikonfigurasi (NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)."
    );
  }
  adminClient = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
  return adminClient;
}

export function isSupabaseStorageConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}

export function voiceCacheKey(text: string, voiceId: string): string {
  const hash = createHash("sha256")
    .update(`${voiceId}:${text}`)
    .digest("hex")
    .slice(0, 32);
  return `tts/${hash}.mp3`;
}

/**
 * Upload an MP3 (or return existing public URL) in the `voice-clips` bucket.
 */
export async function uploadVoiceClip(input: {
  path: string;
  bytes: Buffer;
  contentType?: string;
}): Promise<string> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage
    .from(VOICE_BUCKET)
    .upload(input.path, input.bytes, {
      contentType: input.contentType ?? "audio/mpeg",
      upsert: true,
    });

  if (error) {
    throw unavailable(`Gagal mengunggah voice clip: ${error.message}`);
  }

  const { data } = supabase.storage.from(VOICE_BUCKET).getPublicUrl(input.path);
  return data.publicUrl;
}

export async function getCachedVoiceUrl(path: string): Promise<string | null> {
  if (!isSupabaseStorageConfigured()) return null;
  const supabase = getSupabaseAdmin();
  const { data: pub } = supabase.storage.from(VOICE_BUCKET).getPublicUrl(path);
  try {
    const head = await fetch(pub.publicUrl, { method: "HEAD" });
    if (head.ok) return pub.publicUrl;
  } catch {
    return null;
  }
  return null;
}
