import type { ReactNode } from "react";
import { PollarProvider } from "@/components/providers/pollar-provider";
import { ExternalWalletDialogHost } from "@/components/wallet/external-wallet-dialog";

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <PollarProvider>
      {children}
      <ExternalWalletDialogHost />
    </PollarProvider>
  );
}
