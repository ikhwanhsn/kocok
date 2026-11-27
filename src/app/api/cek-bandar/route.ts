import { z } from "zod";
import { requireUser } from "@/server/auth/require-user";
import { checkBandar } from "@/server/bandar/firecrawl";
import { rateLimit } from "@/server/http/rate-limit";
import { rateLimited } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";

const bodySchema = z.object({
  query: z.string().min(2).max(120),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const rl = rateLimit(`cek-bandar:${user.id}`, 8, 60_000);
    if (!rl.ok) throw rateLimited();

    const body = bodySchema.parse(await request.json());
    const result = await checkBandar(body.query);
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
