import type { User } from "@prisma/client";

export function mapUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email ?? "",
    phone: user.phone ?? undefined,
    avatar: user.avatar ?? user.name.slice(0, 2).toUpperCase(),
    location: user.location ?? "",
    joinedAt: user.createdAt.toISOString().slice(0, 10),
    skorArisan: 0,
    walletAddress: user.walletAddress ?? undefined,
    pollarWalletAddress: user.pollarWalletAddress ?? undefined,
    walletConnected: Boolean(user.walletAddress),
    authProvider: user.authProvider,
    profilePublic: user.profilePublic,
  };
}
