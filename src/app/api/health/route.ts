import { connection } from "next/server";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";
import { jsonError, jsonOk } from "@/server/http/response";

export async function GET() {
  // Health must reflect live DB status, never a build-time snapshot.
  await connection();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const env = getEnv();
    return jsonOk({
      status: "ok",
      cluster: env.SOLANA_CLUSTER,
      googleOAuth: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      switchboard: Boolean(env.SWITCHBOARD_PROGRAM_ID && env.SWITCHBOARD_QUEUE),
      programId: env.KOCOK_PROGRAM_ID || null,
    });
  } catch (error) {
    return jsonError(error);
  }
}
