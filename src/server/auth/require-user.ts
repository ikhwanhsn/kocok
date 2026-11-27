import { prisma } from "@/server/db/prisma";
import { getSession } from "@/server/auth/session";
import { badRequest, unauthorized } from "@/server/http/errors";
import { LINK_EXTERNAL_WALLET_MESSAGE } from "@/lib/link-external-wallet";
import type { User } from "@prisma/client";

export { LINK_EXTERNAL_WALLET_MESSAGE };

export async function requireUser(): Promise<User> {
  const session = await getSession();
  if (!session) throw unauthorized();

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) throw unauthorized("Sesi tidak valid");
  return user;
}

/** Requires the on-chain signing wallet (`walletAddress`), not Pollar managed. */
export async function requireWalletUser(): Promise<User> {
  const user = await requireUser();
  if (!user.walletAddress) {
    throw badRequest(LINK_EXTERNAL_WALLET_MESSAGE);
  }
  return user;
}
