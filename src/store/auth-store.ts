"use client";

import { create } from "zustand";
import type { User } from "@/types/user";
import { authService } from "@/services";

interface AuthState {
  user: User | null;
  hydrated: boolean;
  setUser: (user: User | null) => void;
  hydrate: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  hydrated: false,
  setUser: (user) => set({ user }),
  hydrate: async () => {
    const user = await authService.getCurrentUser();
    set({ user, hydrated: true });
  },
  logout: async () => {
    await authService.logout();
    set({ user: null });
  },
}));
