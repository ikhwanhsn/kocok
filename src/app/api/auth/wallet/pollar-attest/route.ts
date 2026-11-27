import { z } from "zod";
import { issuePollarAttestation } from "@/server/auth/pollar";
import { rateLimit } from "@/server/http/rate-limit";
import { getClientIp } from "@/server/http/client-ip";
import { rateLimited } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";

const bodySchema = z.object({
  walletAddress: z.string().min(32).max(64),
  message: z.string().min(10),
  /** Pollar SDK access token (`getAuthState().session.token.accessToken`). */
  accessToken: z.string().min(16),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = rateLimit(`pollar-attest:${ip}`, 20, 60_000);
    if (!rl.ok) throw rateLimited();

    const body = bodySchema.parse(await request.json());
    const attestation = await issuePollarAttestation(body);
    return jsonOk(attestation);
  } catch (error) {
    return jsonError(error);
  }
}
