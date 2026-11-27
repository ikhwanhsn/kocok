import { z } from "zod";
import { AuthProvider } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { verifyWalletSignature } from "@/server/auth/wallet";
import {
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  getSession,
} from "@/server/auth/session";
import { rateLimit } from "@/server/http/rate-limit";
import { getClientIp } from "@/server/http/client-ip";
import { conflict, rateLimited } from "@/server/http/errors";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";
import { writeAuditLog } from "@/server/audit/log";
import { mapUser } from "@/server/users/map";

const bodySchema = z.object({
  walletAddress: z.string().min(32).max(64),
  signature: z.string().min(64),
  message: z.string().min(10),
  name: z.string().min(2).optional(),
});

const WALLET_TAKEN = "Dompet sudah terhubung ke akun lain";
const POLLAR_WALLET_TAKEN = "Dompet Pollar managed sudah terhubung ke akun lain";
const POLLAR_USER_TAKEN = "Akun Pollar sudah tertaut ke pengguna lain";
const RELINK_BLOCKED =
  "Tidak bisa mengganti dompet: keanggotaan on-chain terikat ke dompet lama. Gunakan Phantom/Solflare yang sama.";

async function assertCanRelinkWallet(userId: string, currentWallet: string | null) {
  if (!currentWallet) return;
  const memberships = await prisma.arisanMember.count({
    where: { userId },
  });
  if (memberships > 0) {
    throw conflict(RELINK_BLOCKED);
  }
}

/** Sign in or create the Pollar-managed user (no-session / switch-account path). */
async function resolveManagedPollarUser(input: {
  walletAddress: string;
  pollarUserId: string;
  name?: string;
}) {
  let user = await prisma.user.findUnique({
    where: { pollarUserId: input.pollarUserId },
  });

  if (!user) {
    const managedTaken = await prisma.user.findUnique({
      where: { pollarWalletAddress: input.walletAddress },
    });
    if (managedTaken) {
      throw conflict(POLLAR_WALLET_TAKEN);
    }

    const displayName =
      input.name?.trim() || `Pollar ${input.walletAddress.slice(0, 4)}`;
    user = await prisma.user.create({
      data: {
        name: displayName,
        authProvider: AuthProvider.WALLET,
        pollarUserId: input.pollarUserId,
        pollarWalletAddress: input.walletAddress,
        walletAddress: null,
        avatar: displayName.slice(0, 2).toUpperCase(),
      },
    });
  } else if (
    user.pollarWalletAddress &&
    user.pollarWalletAddress !== input.walletAddress
  ) {
    const managedTaken = await prisma.user.findUnique({
      where: { pollarWalletAddress: input.walletAddress },
    });
    if (managedTaken && managedTaken.id !== user.id) {
      throw conflict(POLLAR_WALLET_TAKEN);
    }
    user = await prisma.user.update({
      where: { id: user.id },
      data: { pollarWalletAddress: input.walletAddress },
    });
  } else if (!user.pollarWalletAddress) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { pollarWalletAddress: input.walletAddress },
    });
  }
  // Never overwrite walletAddress on managed Pollar login.
  return user;
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = rateLimit(`wallet-verify:${ip}`, 10, 60_000);
    if (!rl.ok) throw rateLimited();

    const body = bodySchema.parse(await request.json());
    const verified = await verifyWalletSignature(body);
    // Pollar attestation = managed wallet proof (HMAC). Ed25519 = external signer.
    const isManagedPollar = Boolean(verified.pollarUserId);

    const session = await getSession();
    let user;

    if (session) {
      const existing = await prisma.user.findUnique({
        where: { id: session.userId },
      });
      if (!existing) throw conflict("Sesi tidak valid");

      if (isManagedPollar) {
        const verifiedPollarId = verified.pollarUserId!;
        const pollarOwner = await prisma.user.findUnique({
          where: { pollarUserId: verifiedPollarId },
        });

        const hasDifferentPollarId =
          existing.pollarUserId != null &&
          existing.pollarUserId !== verifiedPollarId;
        // Legacy Pollar accounts may have managed wallet but no pollarUserId yet.
        const wasCreatedViaPollar = Boolean(
          existing.pollarUserId || existing.pollarWalletAddress
        );
        const shouldSwitchAccount =
          hasDifferentPollarId ||
          (!existing.pollarUserId && !pollarOwner && !wasCreatedViaPollar);

        if (shouldSwitchAccount) {
          // Never overwrite a non-null pollarUserId; never attach a free Pollar
          // identity onto a non-Pollar (e.g. Google) stale session.
          await clearSessionCookie();
          user = await resolveManagedPollarUser({
            walletAddress: body.walletAddress,
            pollarUserId: verifiedPollarId,
            name: body.name,
          });
        } else {
          if (pollarOwner && pollarOwner.id !== existing.id) {
            throw conflict(POLLAR_USER_TAKEN);
          }

          const managedTaken = await prisma.user.findUnique({
            where: { pollarWalletAddress: body.walletAddress },
          });
          if (managedTaken && managedTaken.id !== existing.id) {
            throw conflict(POLLAR_WALLET_TAKEN);
          }

          user = await prisma.user.update({
            where: { id: existing.id },
            data: {
              pollarWalletAddress: body.walletAddress,
              // Only set pollarUserId when the session user has none (legacy).
              // Never overwrite an existing non-null value with a different one.
              ...(existing.pollarUserId
                ? {}
                : verified.pollarUserId
                  ? { pollarUserId: verified.pollarUserId }
                  : {}),
            },
          });
        }
      } else {
        const walletTaken = await prisma.user.findUnique({
          where: { walletAddress: body.walletAddress },
        });
        if (walletTaken && walletTaken.id !== existing.id) {
          throw conflict(WALLET_TAKEN);
        }

        if (
          existing.walletAddress &&
          existing.walletAddress !== body.walletAddress
        ) {
          await assertCanRelinkWallet(existing.id, existing.walletAddress);
        }

        user = await prisma.user.update({
          where: { id: existing.id },
          data: { walletAddress: body.walletAddress },
        });
      }
    } else if (isManagedPollar) {
      user = await resolveManagedPollarUser({
        walletAddress: body.walletAddress,
        pollarUserId: verified.pollarUserId!,
        name: body.name,
      });
    } else {
      user = await prisma.user.findUnique({
        where: { walletAddress: body.walletAddress },
      });
      if (!user) {
        user = await prisma.user.create({
          data: {
            name: body.name ?? `Wallet ${body.walletAddress.slice(0, 4)}`,
            authProvider: AuthProvider.WALLET,
            walletAddress: body.walletAddress,
            avatar: body.walletAddress.slice(0, 2).toUpperCase(),
          },
        });
      }
    }

    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
    });
    await setSessionCookie(token);
    await writeAuditLog({
      action: "WALLET_AUTH",
      actorId: user.id,
      metadata: {
        walletAddress: isManagedPollar ? undefined : body.walletAddress,
        pollarWalletAddress: isManagedPollar ? body.walletAddress : undefined,
        ...(verified.pollarUserId
          ? { pollarUserId: verified.pollarUserId }
          : {}),
      },
    });

    return jsonOk(serializeBigInt(mapUser(user)));
  } catch (error) {
    return jsonError(error);
  }
}
