import { clearSessionCookie } from "@/server/auth/session";
import { jsonError, jsonOk } from "@/server/http/response";

export async function POST() {
  try {
    await clearSessionCookie();
    return jsonOk({ success: true });
  } catch (error) {
    return jsonError(error);
  }
}
