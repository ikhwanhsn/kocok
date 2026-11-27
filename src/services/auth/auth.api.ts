import { apiFetch } from "@/lib/api-client";
import type { User } from "@/types/user";
import type {
  AuthService,
  LoginCredentials,
  RegisterData,
} from "./auth.interface";

async function me(): Promise<User | null> {
  try {
    return await apiFetch<User>("/api/auth/me");
  } catch {
    return null;
  }
}

export const GOOGLE_OAUTH_START_PATH = "/api/auth/google";

export const authApiService: AuthService = {
  async login(credentials: LoginCredentials): Promise<User> {
    return apiFetch<User>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
  },

  async loginWithGoogle(navigate): Promise<User> {
    if (!navigate) {
      throw new Error("loginWithGoogle requires router.push from a Client Component");
    }
    navigate(GOOGLE_OAUTH_START_PATH);
    return new Promise(() => undefined);
  },

  async register(data: RegisterData): Promise<User> {
    return apiFetch<User>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async logout(): Promise<void> {
    await apiFetch("/api/auth/logout", { method: "POST" });
  },

  getCurrentUser: me,
};

export async function linkWallet(input: {
  walletAddress: string;
  signature: string;
  message: string;
  name?: string;
}): Promise<User> {
  return apiFetch<User>("/api/auth/wallet/verify", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function requestWalletNonce(walletAddress: string) {
  return apiFetch<{ nonce: string; expiresAt: string; message: string }>(
    "/api/auth/wallet/nonce",
    {
      method: "POST",
      body: JSON.stringify({ walletAddress }),
    }
  );
}
