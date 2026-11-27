import { getEnv } from "@/server/env";
import { unavailable } from "@/server/http/errors";
import {
  getCachedVoiceUrl,
  isSupabaseStorageConfigured,
  uploadVoiceClip,
  voiceCacheKey,
} from "@/server/storage/supabase";

const ELEVEN_BASE = "https://api.elevenlabs.io/v1";

export function isElevenLabsConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID);
}

export function winnerAnnouncementText(input: {
  name: string;
  group: string;
  round: number;
}): string {
  return `Selamat ${input.name}, arisan ${input.group} putaran ${input.round} jatuh ke kamu!`;
}

export function unpaidReminderText(input: {
  name: string;
  group: string;
  round: number;
}): string {
  return `Halo ${input.name}, iuran arisan ${input.group} putaran ${input.round} belum dibayar. Yuk lunasi agar undian tetap adil.`;
}

async function synthesizeMp3(text: string): Promise<Buffer> {
  const env = getEnv();
  if (!env.ELEVENLABS_API_KEY || !env.ELEVENLABS_VOICE_ID) {
    throw unavailable(
      "ElevenLabs belum dikonfigurasi (ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID)."
    );
  }

  const res = await fetch(
    `${ELEVEN_BASE}/text-to-speech/${env.ELEVENLABS_VOICE_ID}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": env.ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.75,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw unavailable(
      `ElevenLabs TTS gagal (${res.status}): ${errText.slice(0, 200)}`
    );
  }

  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}

/**
 * Generate Indonesian TTS MP3, cache in Supabase Storage, return public URL.
 * Server-only — never expose ELEVENLABS_* keys to the client.
 */
export async function generateIndonesianTts(text: string): Promise<{
  url: string;
  cached: boolean;
  text: string;
}> {
  const env = getEnv();
  const voiceId = env.ELEVENLABS_VOICE_ID || "default";
  const path = voiceCacheKey(text, voiceId);

  if (isSupabaseStorageConfigured()) {
    const existing = await getCachedVoiceUrl(path);
    if (existing) {
      // list-based cache probe can be optimistic; still return public URL path
      return { url: existing, cached: true, text };
    }
  }

  const mp3 = await synthesizeMp3(text);

  if (!isSupabaseStorageConfigured()) {
    // Dev fallback: data URL (not persisted). Prefer configuring Supabase Storage.
    const dataUrl = `data:audio/mpeg;base64,${mp3.toString("base64")}`;
    return { url: dataUrl, cached: false, text };
  }

  const url = await uploadVoiceClip({ path, bytes: mp3 });
  return { url, cached: false, text };
}

export async function generateWinnerAnnouncement(input: {
  name: string;
  group: string;
  round: number;
}) {
  const text = winnerAnnouncementText(input);
  return generateIndonesianTts(text);
}

export async function generateUnpaidReminderClip(input: {
  name: string;
  group: string;
  round: number;
}) {
  const text = unpaidReminderText(input);
  return generateIndonesianTts(text);
}
