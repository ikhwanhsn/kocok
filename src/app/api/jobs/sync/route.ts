import { getEnv } from "@/server/env";
import { unauthorized } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";
import { secureCompare } from "@/server/http/secure-compare";
import { runIndexerTick } from "@/server/solana/indexer";

export async function POST(request: Request) {
  try {
    const secret = request.headers.get("x-cron-secret");
    if (!secureCompare(secret, getEnv().CRON_SECRET)) {
      throw unauthorized("Cron secret invalid");
    }
    const result = await runIndexerTick();
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
