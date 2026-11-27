import { z } from "zod";
import bcrypt from "bcryptjs";
import { AuthProvider } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  createSessionToken,
  setSessionCookie,
} from "@/server/auth/session";
import { rateLimit } from "@/server/http/rate-limit";
import { getClientIp } from "@/server/http/client-ip";
import { conflict, rateLimited } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";
import { mapUser } from "@/server/users/map";
import { writeAuditLog } from "@/server/audit/log";

const bodySchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  phone: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = rateLimit(`register:${ip}`, 10, 60_000);
    if (!rl.ok) throw rateLimited();

    const body = bodySchema.parse(await request.json());
    const existing = await prisma.user.findUnique({
      where: { email: body.email },
    });
    if (existing) throw conflict("Email sudah terdaftar");

    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        phone: body.phone,
        passwordHash,
        authProvider: AuthProvider.EMAIL,
        avatar: body.name
          .split(" ")
          .map((p) => p[0])
          .join("")
          .slice(0, 2)
          .toUpperCase(),
      },
    });

    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
    });
    await setSessionCookie(token);
    await writeAuditLog({ action: "EMAIL_REGISTER", actorId: user.id });
    return jsonOk(mapUser(user), undefined, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
