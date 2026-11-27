import { beforeAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { AuthProvider } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

// Needs a real Postgres; skipped when DATABASE_URL is not set (e.g. CI).
describe.skipIf(!process.env.DATABASE_URL)("auth user persistence", () => {
  const email = `vitest_${Date.now()}@kocok.test`;

  beforeAll(() => {
    // Ensure env is loaded for Prisma
    expect(process.env.DATABASE_URL).toBeTruthy();
  });

  it("creates and authenticates an email user", async () => {
    const passwordHash = await bcrypt.hash("demo123a", 10);
    const user = await prisma.user.create({
      data: {
        email,
        name: "Vitest User",
        passwordHash,
        authProvider: AuthProvider.EMAIL,
        avatar: "VU",
      },
    });
    expect(user.id).toBeTruthy();

    const found = await prisma.user.findUnique({ where: { email } });
    expect(found).not.toBeNull();
    const ok = await bcrypt.compare("demo123a", found!.passwordHash!);
    expect(ok).toBe(true);

    await prisma.user.delete({ where: { id: user.id } });
  });
});
