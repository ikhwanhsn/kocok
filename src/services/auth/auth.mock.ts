import { currentUser } from "@/lib/mock-data/users";
import type { User } from "@/types/user";
import type {
  AuthService,
  LoginCredentials,
  RegisterData,
} from "./auth.interface";

const AUTH_KEY = "kocok_auth_user";

function delay(ms = 800) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const authMockService: AuthService = {
  async login(credentials: LoginCredentials): Promise<User> {
    void credentials;
    await delay();
    if (typeof window !== "undefined") {
      localStorage.setItem(AUTH_KEY, JSON.stringify(currentUser));
    }
    return currentUser;
  },

  async loginWithGoogle(): Promise<User> {
    await delay(1000);
    if (typeof window !== "undefined") {
      localStorage.setItem(AUTH_KEY, JSON.stringify(currentUser));
    }
    return currentUser;
  },

  async register(data: RegisterData): Promise<User> {
    await delay();
    const user: User = {
      ...currentUser,
      name: data.name,
      email: data.email,
      phone: data.phone,
    };
    if (typeof window !== "undefined") {
      localStorage.setItem(AUTH_KEY, JSON.stringify(user));
    }
    return user;
  },

  async logout(): Promise<void> {
    await delay(300);
    if (typeof window !== "undefined") {
      localStorage.removeItem(AUTH_KEY);
    }
  },

  async getCurrentUser(): Promise<User | null> {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  },
};
