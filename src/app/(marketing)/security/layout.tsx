import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Security",
  description:
    "KOCOK security: on-chain custody in a program vault, encrypted connections, role-based access, rate limiting, and an open-source Solana program.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
