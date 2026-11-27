import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  /** Direct (non-pooler) Postgres URL — used by Prisma when pointing at Supabase. */
  DIRECT_URL: z.string().min(1).optional(),
  AUTH_SECRET: z.string().min(32),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  APP_URL: z.string().url().default("http://localhost:3000"),
  API_URL: z.string().url().default("http://localhost:3000"),
  SOLANA_CLUSTER: z.enum(["devnet", "testnet", "mainnet-beta"]).default("devnet"),
  SOLANA_RPC_URL: z.string().url().default("https://api.devnet.solana.com"),
  KOCOK_PROGRAM_ID: z.string().optional().default(""),
  USDC_MINT: z
    .string()
    .default("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"),
  SWITCHBOARD_PROGRAM_ID: z.string().optional().default(""),
  SWITCHBOARD_QUEUE: z.string().optional().default(""),
  SWITCHBOARD_ORACLE_QUEUE: z.string().optional().default(""),
  SWITCHBOARD_CROSSBAR_URL: z.string().optional().default(""),
  CRON_SECRET: z.string().min(8),

  // Pollar (publishable is client-safe; secret is server-only)
  NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY: z.string().optional().default(""),
  POLLAR_SECRET_KEY: z.string().optional().default(""),

  // ElevenLabs (server-only)
  ELEVENLABS_API_KEY: z.string().optional().default(""),
  ELEVENLABS_VOICE_ID: z.string().optional().default(""),

  // Supabase (anon/url public for Realtime; service role server-only)
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional().default(""),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),

  // Firecrawl (optional, server-only)
  FIRECRAWL_API_KEY: z.string().optional().default(""),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cached: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const data = parsed.data;
  if (!data.DIRECT_URL) {
    data.DIRECT_URL = data.DATABASE_URL;
  }
  cached = data;
  return cached;
}

export function isGoogleOAuthConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function isSwitchboardConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.SWITCHBOARD_PROGRAM_ID && env.SWITCHBOARD_QUEUE);
}

export function isPollarServerConfigured(): boolean {
  return Boolean(getEnv().POLLAR_SECRET_KEY);
}
