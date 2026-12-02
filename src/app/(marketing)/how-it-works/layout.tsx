import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How KOCOK works: create an arisan, contribute USDC to an on-chain vault, and run a draw anyone can verify.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
