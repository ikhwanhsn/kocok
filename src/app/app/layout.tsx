"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { PollarProvider } from "@/components/providers/pollar-provider";
import { ExternalWalletDialogHost } from "@/components/wallet/external-wallet-dialog";
import { useAuthStore } from "@/store/auth-store";
import { t } from "@/i18n";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, hydrated, hydrate } = useAuthStore();
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated) return;
    if (!user && !demoMode) {
      router.replace("/login");
    }
  }, [hydrated, user, router, demoMode]);

  let content: React.ReactNode;

  if (!hydrated) {
    content = (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-xl bg-mint" />
          <p className="text-sm text-muted">{t("Loading dashboard…", "Memuat dashboard...")}</p>
        </div>
      </div>
    );
  } else if (!user && !demoMode) {
    content = (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted">{t("Redirecting to sign in…", "Mengalihkan ke halaman masuk...")}</p>
      </div>
    );
  } else {
    content = (
      <div className="flex min-h-screen bg-background">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileNav />
          <main className="flex min-h-0 flex-1 flex-col">{children}</main>
        </div>
      </div>
    );
  }

  return (
    <PollarProvider>
      {content}
      <ExternalWalletDialogHost />
    </PollarProvider>
  );
}
