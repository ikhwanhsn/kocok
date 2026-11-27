import { z } from "zod";
import { createWalletNonce } from "@/server/auth/wallet";
import { rateLimit } from "@/server/http/rate-limit";
import { getClientIp } from "@/server/http/client-ip";
import { rateLimited } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";

const bodySchema = z.object({
  walletAddress: z.string().min(32).max(64),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = rateLimit(`wallet-nonce:${ip}`, 20, 60_000);
    if (!rl.ok) throw rateLimited();

    const body = bodySchema.parse(await request.json());
    const result = await createWalletNonce(body.walletAddress);
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
