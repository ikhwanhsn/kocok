import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/server/db/prisma";
import {
  createSessionToken,
  setSessionCookie,
} from "@/server/auth/session";
import { rateLimit } from "@/server/http/rate-limit";
import { getClientIp } from "@/server/http/client-ip";
import { rateLimited, unauthorized } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";
import { mapUser } from "@/server/users/map";
import { writeAuditLog } from "@/server/audit/log";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = rateLimit(`login:${ip}`, 20, 60_000);
    if (!rl.ok) throw rateLimited();

    const body = bodySchema.parse(await request.json());
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user?.passwordHash) {
      throw unauthorized("Email atau kata sandi salah");
    }
    const ok = await bcrypt.compare(body.password, user.passwordHash);
    if (!ok) throw unauthorized("Email atau kata sandi salah");

    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
    });
    await setSessionCookie(token);
    await writeAuditLog({ action: "EMAIL_LOGIN", actorId: user.id });
    return jsonOk(mapUser(user));
  } catch (error) {
    return jsonError(error);
  }
}
