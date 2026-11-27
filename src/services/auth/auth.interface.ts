import type { User } from "@/types/user";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

export type NavigateFn = (href: string) => void;

export interface AuthService {
  login(credentials: LoginCredentials): Promise<User>;
  /** Pass `router.push` from a Client Component to start Google OAuth. */
  loginWithGoogle(navigate?: NavigateFn): Promise<User>;
  register(data: RegisterData): Promise<User>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
}
