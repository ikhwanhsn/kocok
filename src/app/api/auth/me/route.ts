import { requireUser } from "@/server/auth/require-user";
import { jsonError, jsonOk } from "@/server/http/response";
import { mapUser } from "@/server/users/map";

export async function GET() {
  try {
    const user = await requireUser();
    return jsonOk(mapUser(user));
  } catch (error) {
    return jsonError(error);
  }
}
